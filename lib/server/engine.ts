import 'server-only'
import { pool } from '@/lib/db'
import type { PoolClient } from 'pg'
import { bsFetch, normalizeTag } from '@/lib/brawlstars'
import { MISSIONS, type Category, type Mission } from '@/lib/missions'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { ensureMarketSchema, getEquippedBonus } from '@/lib/server/market'
import { ensureSeasonsSchema, awardSeasonXpInTransaction } from '@/lib/server/seasons'

export const CATEGORIES: Category[] = ['daily', 'weekly', 'monthly', 'seasonal', 'unlimited']
export const DAILY_BC_CAP = 800
const TZ = 'Europe/Warsaw'
const SYNC_COOLDOWN_MS = 5 * 60 * 1000

/* ---------- periods (all in Europe/Warsaw, DST-safe via Postgres) ---------- */

export type Period = { start: string; end: string | null; key: string }

export async function getPeriods(): Promise<Record<Category, Period>> {
  await ensureSeasonsSchema()
  const r = await pool.query(`
    WITH w AS (SELECT now() AT TIME ZONE '${TZ}' AS n)
    SELECT
      date_trunc('day', n) AS d, date_trunc('week', n) AS wk, date_trunc('month', n) AS mo, date_trunc('quarter', n) AS q,
      date_trunc('day', n) + interval '1 day' AS d_end, date_trunc('week', n) + interval '1 week' AS wk_end,
      date_trunc('month', n) + interval '1 month' AS mo_end, date_trunc('quarter', n) + interval '3 months' AS q_end
    FROM w`)
  const x = r.rows[0]
  const activeSeason = await pool.query("SELECT id,starts_at,ends_at FROM season_definitions WHERE published=true AND paused=false AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 1")
  const season = activeSeason.rows[0] as { id:string; starts_at:Date; ends_at:Date } | undefined
  const iso = (v: Date) => {
    // value is a "wall clock" in Warsaw returned as a naive timestamp; convert via SQL-free formatting
    const p = (n: number) => String(n).padStart(2, '0')
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())} ${p(v.getHours())}:${p(v.getMinutes())}:${p(v.getSeconds())}`
  }
  const k = (v: Date, len: number) => iso(v).slice(0, len)
  return {
    daily: { start: iso(x.d), end: iso(x.d_end), key: k(x.d, 10) },
    weekly: { start: iso(x.wk), end: iso(x.wk_end), key: k(x.wk, 10) },
    monthly: { start: iso(x.mo), end: iso(x.mo_end), key: k(x.mo, 7) },
    seasonal: season ? { start: iso(season.starts_at), end: iso(season.ends_at), key: season.id } : { start: iso(x.q), end: iso(x.q_end), key: `${k(x.q, 4)}-Q${Math.floor(x.q.getMonth() / 3) + 1}` },
    unlimited: { start: '1970-01-01 00:00:00', end: null, key: 'all' },
  }
}

// Naive Warsaw wall-clock string -> timestamptz in SQL
const AT = `($2::timestamp AT TIME ZONE '${TZ}')`

/* ---------- metrics ---------- */

export type Metrics = {
  trophyDelta: number
  highestDelta: number
  expDelta: number
  victoryDelta: number
  battles: number
  maxBrawlerBattles: number
  maxModeBattles: number
  distinctBrawlers: number
  missionsClaimed: number
  dailyClaimed: number
  bcEarned: number
  activeDays: number
  achUnlocked: number
  dailyBonus: number
}

async function metricsFor(userId: string, period: Period): Promise<Metrics> {
  const args = [userId, period.start]
  const [base, latest, bat, claims, led, act, ach] = await Promise.all([
    pool.query(
      `SELECT trophies, highest_trophies, exp_points, victories FROM snapshots
       WHERE user_id=$1 AND created_at <= ${AT} ORDER BY created_at DESC LIMIT 1`,
      args,
    ),
    pool.query(
      `SELECT trophies, highest_trophies, exp_points, victories, created_at FROM snapshots
       WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1`,
      [userId],
    ),
    pool.query(
      `SELECT mode, brawler, count(*)::int AS c FROM battles
       WHERE user_id=$1 AND battle_time >= ${AT} GROUP BY mode, brawler`,
      args,
    ),
    pool.query(
      `SELECT count(*)::int AS total, count(*) FILTER (WHERE mission_id LIKE 'd-%')::int AS daily
       FROM mission_claims WHERE user_id=$1 AND claimed_at >= ${AT}`,
      args,
    ),
    pool.query(
      `SELECT COALESCE(sum(amount),0)::int AS s FROM bc_ledger
       WHERE user_id=$1 AND created_at >= ${AT} AND amount > 0 AND source_type IN ('mission','achievement')`,
      args,
    ),
    pool.query(
      `SELECT count(DISTINCT day) FILTER (WHERE kind='login')::int AS days,
              count(*) FILTER (WHERE kind='daily_bonus')::int AS bonus
       FROM activity WHERE user_id=$1 AND day >= ($2::timestamp)::date`,
      args,
    ),
    pool.query(`SELECT count(*)::int AS c FROM user_achievements WHERE user_id=$1 AND unlocked_at >= ${AT}`, args),
  ])

  const l = latest.rows[0]
  // Baseline: last snapshot before the period, otherwise the earliest snapshot inside it.
  let b = base.rows[0]
  if (!b && l) {
    const first = await pool.query(
      `SELECT trophies, highest_trophies, exp_points, victories FROM snapshots WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1`,
      [userId],
    )
    b = first.rows[0]
  }
  const d = (k: string) => (l && b ? Math.max(0, l[k] - b[k]) : 0)

  const byBrawler = new Map<string, number>()
  const byMode = new Map<string, number>()
  let battles = 0
  for (const r of bat.rows) {
    battles += r.c
    if (r.brawler) byBrawler.set(r.brawler, (byBrawler.get(r.brawler) ?? 0) + r.c)
    if (r.mode) byMode.set(r.mode, (byMode.get(r.mode) ?? 0) + r.c)
  }

  return {
    trophyDelta: d('trophies'),
    highestDelta: d('highest_trophies'),
    expDelta: d('exp_points'),
    victoryDelta: d('victories'),
    battles,
    maxBrawlerBattles: Math.max(0, ...byBrawler.values()),
    maxModeBattles: Math.max(0, ...byMode.values()),
    distinctBrawlers: byBrawler.size,
    missionsClaimed: claims.rows[0].total,
    dailyClaimed: claims.rows[0].daily,
    bcEarned: led.rows[0].s,
    activeDays: act.rows[0].days,
    achUnlocked: ach.rows[0].c,
    dailyBonus: act.rows[0].bonus,
  }
}

export type Globals = {
  trophiesNow: number
  victoriesNow: number
  streak: number
  friends: number
  totalClaims: number
  linked: boolean
  lastSyncAt: string | null
}

export async function getGlobals(userId: string): Promise<Globals> {
  const [snap, link, streak, friends, claims] = await Promise.all([
    pool.query(`SELECT trophies, victories FROM snapshots WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1`, [userId]),
    pool.query(`SELECT last_sync_at FROM linked_accounts WHERE "userId"=$1`, [userId]),
    pool.query(
      `SELECT day FROM activity WHERE user_id=$1 AND kind='login' ORDER BY day DESC LIMIT 400`,
      [userId],
    ),
    pool.query(
      `SELECT count(*)::int AS c FROM friendships WHERE status='accepted' AND (requester=$1 OR addressee=$1)`,
      [userId],
    ),
    pool.query(`SELECT count(*)::int AS c FROM mission_claims WHERE user_id=$1`, [userId]),
  ])
  let streakDays = 0
  const today = new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date()) + 'T00:00:00Z').getTime()
  const days = streak.rows.map((r) => new Date(r.day).getTime())
  const set = new Set(streak.rows.map((r) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC' }).format(new Date(r.day))))
  void days
  let cursor = today
  if (!set.has(new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC' }).format(new Date(cursor)))) cursor -= 86400000
  while (set.has(new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC' }).format(new Date(cursor)))) {
    streakDays++
    cursor -= 86400000
  }
  return {
    trophiesNow: snap.rows[0]?.trophies ?? 0,
    victoriesNow: snap.rows[0]?.victories ?? 0,
    streak: streakDays,
    friends: friends.rows[0].c,
    totalClaims: claims.rows[0].c,
    linked: link.rowCount === 1,
    lastSyncAt: link.rows[0]?.last_sync_at ?? null,
  }
}

/* ---------- mission rules ---------- */

type Source = keyof Metrics | 'trophiesNow' | 'victoriesNow' | 'streak' | 'friends' | 'totalClaims' | 'unavailable'

function num(code: string) {
  return parseInt(code.split('-')[1], 10)
}

export function ruleFor(m: Mission): Source {
  const n = num(m.code)
  const inR = (a: number, b: number) => n >= a && n <= b
  switch (m.category) {
    case 'daily':
      return (['battles', 'trophyDelta', 'maxBrawlerBattles', 'maxModeBattles', 'victoryDelta', 'missionsClaimed', 'dailyBonus', 'battles'] as Source[])[n - 1]
    case 'weekly':
      return (['trophyDelta', 'battles', 'distinctBrawlers', 'highestDelta', 'dailyClaimed', 'missionsClaimed', 'bcEarned', 'victoryDelta', 'activeDays', 'achUnlocked', 'streak', 'maxBrawlerBattles'] as Source[])[n - 1]
    case 'monthly':
      return inR(1, 5) ? 'trophyDelta' : inR(6, 10) ? 'battles' : inR(11, 15) ? 'activeDays' : inR(16, 20) ? 'missionsClaimed' : 'expDelta'
    case 'seasonal':
      return inR(1, 9) ? 'bcEarned' : inR(10, 18) ? 'missionsClaimed' : inR(19, 27) ? 'activeDays' : inR(28, 36) ? 'trophyDelta' : 'achUnlocked'
    case 'unlimited':
      return inR(1, 9) ? 'trophiesNow' : inR(10, 18) ? 'victoriesNow' : inR(19, 27) ? 'streak' : inR(28, 36) ? 'friends' : 'totalClaims'
  }
}

const NEEDS_LINK: Source[] = ['trophyDelta', 'highestDelta', 'expDelta', 'victoryDelta', 'battles', 'maxBrawlerBattles', 'maxModeBattles', 'distinctBrawlers', 'trophiesNow', 'victoriesNow']

export type MissionState = 'idle' | 'in_progress' | 'ready' | 'claimed' | 'needs_link' | 'unavailable' | 'inactive' | 'locked'

export type MissionProgress = {
  id: string
  value: number
  target: number
  state: MissionState
  periodKey: string
  bc: number
  unlockAt?: string
}

export async function getMissionConfig() {
  const r = await pool.query('SELECT mission_id, active, bc_override FROM mission_config')
  return new Map<string, { active: boolean; bc: number | null }>(r.rows.map((x) => [x.mission_id, { active: x.active, bc: x.bc_override }]))
}

export async function computeProgress(userId: string): Promise<{ items: Record<string, MissionProgress>; globals: Globals; periods: Record<Category, Period> }> {
  const periods = await getPeriods()
  const [globals, config, claimsRes, ...ms] = await Promise.all([
    getGlobals(userId),
    getMissionConfig(),
    pool.query(`SELECT mission_id, period_key, claimed_at FROM mission_claims WHERE user_id=$1`, [userId]),
    ...CATEGORIES.map((c) => metricsFor(userId, periods[c])),
  ])
  const metrics = Object.fromEntries(CATEGORIES.map((c, i) => [c, ms[i]])) as Record<Category, Metrics>
  const claimed = new Set(claimsRes.rows.map((r) => `${r.mission_id}|${r.period_key}`))

  const items: Record<string, MissionProgress> = {}
  for (const m of MISSIONS) {
    const cfg = config.get(m.id)
    const rule = ruleFor(m)
    const key = periods[m.category].key
    const bc = cfg?.bc ?? m.bc
    let value = 0
    if (rule !== 'unavailable') {
      value = (rule in globals ? (globals as Record<string, any>)[rule] : (metrics[m.category] as Record<string, number>)[rule]) ?? 0
    }
    // a daily "complete another challenge" mission must not count itself
    let state: MissionState
    if (cfg && !cfg.active) state = 'inactive'
    else if (claimed.has(`${m.id}|${key}`)) state = 'claimed'
    else if (rule === 'unavailable') state = 'unavailable'
    else if (NEEDS_LINK.includes(rule) && !globals.linked) state = 'needs_link'
    else if (value >= m.target) state = 'ready'
    else state = value > 0 ? 'in_progress' : 'idle'
    items[m.id] = { id: m.id, value: Math.min(value, m.target), target: m.target, state, periodKey: key, bc }
  }
  // Sequential missions unlock on a season-wide calendar, not after each claim.
  const cooldowns: Record<Category, number> = { daily: 10*60_000, weekly: 30*60_000, monthly: 2*60*60_000, seasonal: 0, unlimited: 4*60*60_000 }
  for (const category of CATEGORIES) {
    const ordered = MISSIONS.filter((mission) => mission.category === category)
    const categoryClaims = claimsRes.rows.filter((claim) => claim.period_key === periods[category].key && ordered.some((mission) => mission.id === claim.mission_id))
    if (category === 'seasonal') {
      const start = new Date(periods.seasonal.start.replace(' ', 'T') + 'Z').getTime()
      const end = periods.seasonal.end ? new Date(periods.seasonal.end.replace(' ', 'T') + 'Z').getTime() : start
      let previousClaimed = true
      for (let index = 0; index < ordered.length; index++) {
        const mission = ordered[index]
        const item = items[mission.id]
        if (!item || item.state === 'inactive') continue
        if (item.state === 'claimed') { previousClaimed = true; continue }
        const scheduledAt = start + (end - start) * Math.floor(index / 2) / Math.ceil(ordered.length / 2)
        if (Date.now() < scheduledAt) {
          item.state = 'locked'; item.value = 0; item.unlockAt = new Date(scheduledAt).toISOString()
        } else if (!previousClaimed) {
          item.state = 'locked'; item.value = 0; delete item.unlockAt
        }
        previousClaimed = false
      }
      continue
    }
    const lastClaim = categoryClaims.sort((a,b) => new Date(b.claimed_at).getTime()-new Date(a.claimed_at).getTime())[0]
    const unlockAt = lastClaim ? new Date(new Date(lastClaim.claimed_at).getTime()+cooldowns[category]).toISOString() : null
    for (const mission of ordered) {
      const item = items[mission.id]
      if (!item || item.state === 'inactive' || item.state === 'claimed') continue
      // Only seasonal missions are sequential. Other categories remain independently claimable.
      if (unlockAt && Date.now() < new Date(unlockAt).getTime()) {
        item.state = 'locked'; item.value = 0; item.unlockAt = unlockAt
      }
    }
  }
  return { items, globals, periods }
}

/* ---------- ledger ---------- */

export class EconomyError extends Error {}

type CreditOptions = {
  userId: string
  amount: number
  reason: string
  sourceType: 'mission' | 'achievement' | 'admin' | 'reward'
  sourceId: string
  idempotencyKey: string
  actor?: string
  capDaily?: boolean
}

/** Append a reward while the caller owns the user's bc advisory lock and transaction. */
export async function creditInTransaction(client: PoolClient, opts: CreditOptions) {
  if (!Number.isSafeInteger(opts.amount) || opts.amount === 0) throw new EconomyError('invalid_amount')
  const dup = await client.query('SELECT id,balance_after FROM bc_ledger WHERE idempotency_key=$1', [opts.idempotencyKey])
  if (dup.rows[0]) return { duplicate: true as const, balance: dup.rows[0].balance_after as number }
  if (opts.capDaily && opts.amount > 0) {
    const today = await client.query(
      `SELECT COALESCE(sum(amount),0)::int AS s FROM bc_ledger
       WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement','reward')
       AND (created_at AT TIME ZONE '${TZ}')::date = (now() AT TIME ZONE '${TZ}')::date`,
      [opts.userId],
    )
    if (today.rows[0].s + opts.amount > DAILY_BC_CAP) throw new EconomyError('daily_cap')
  }
  const bal = await client.query('SELECT COALESCE(sum(amount),0)::int AS b FROM bc_ledger WHERE user_id=$1', [opts.userId])
  const after = bal.rows[0].b + opts.amount
  if (after < 0) throw new EconomyError('insufficient')
  await client.query(
    `INSERT INTO bc_ledger (user_id,amount,reason,source_type,source_id,idempotency_key,balance_after,actor)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [opts.userId,opts.amount,opts.reason,opts.sourceType,opts.sourceId,opts.idempotencyKey,after,opts.actor??'system'],
  )
  return { duplicate: false as const, balance: after }
}

export async function credit(opts: CreditOptions) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`bc:${opts.userId}`])
    const result = await creditInTransaction(client, opts)
    await client.query('COMMIT')
    return result
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

export async function claimMission(userId: string, missionId: string) {
  await ensureMarketSchema()
  await ensureSeasonsSchema()
  const m = MISSIONS.find((x) => x.id === missionId)
  if (!m) return { error: 'not_found' as const }
  const { items } = await computeProgress(userId)
  const p = items[m.id]
  if (!p || p.state === 'claimed') return { error: 'already_claimed' as const }
  if (p.state === 'locked') return p.unlockAt ? { error: 'cooldown' as const, unlockAt: p.unlockAt } : { error: 'mission_locked' as const }
  if (p.state !== 'ready') return { error: 'not_ready' as const }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`bc:${userId}`])
    const cooldowns: Record<Category, number> = { daily: 10*60_000, weekly: 30*60_000, monthly: 2*60*60_000, seasonal: 0, unlimited: 4*60*60_000 }
    const prefix: Record<Category,string> = { daily:'d-', weekly:'w-', monthly:'m-', seasonal:'s-', unlimited:'u-' }
    const latest = await client.query('SELECT claimed_at FROM mission_claims WHERE user_id=$1 AND period_key=$2 AND mission_id LIKE $3 ORDER BY claimed_at DESC LIMIT 1',[userId,p.periodKey,prefix[m.category]+'%'])
    if (m.category !== 'seasonal' && latest.rowCount && Date.now()-new Date(latest.rows[0].claimed_at).getTime()<cooldowns[m.category]) { const unlockAt=new Date(new Date(latest.rows[0].claimed_at).getTime()+cooldowns[m.category]).toISOString(); await client.query('ROLLBACK'); return { error:'cooldown' as const, unlockAt } }
    const bonusType = m.category === 'daily' ? 'daily' : m.category === 'weekly' ? 'weekly' : m.category === 'monthly' ? 'monthly' : m.category === 'seasonal' ? 'event' : null
    const bonusPercent = bonusType ? await getEquippedBonus(userId, bonusType) : 0
    const rewardBc = p.bc + Math.floor((p.bc * bonusPercent) / 100)
    const ins = await client.query(
      `INSERT INTO mission_claims (user_id,mission_id,period_key,bc,base_bc,bonus_percent)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING 1`,
      [userId,m.id,p.periodKey,rewardBc,p.bc,bonusPercent],
    )
    if (!ins.rowCount) {
      await client.query('ROLLBACK')
      return { error: 'already_claimed' as const }
    }
    const result = await creditInTransaction(client, {
      userId,amount:rewardBc,reason:`Misja: ${m.title}`,sourceType:'mission',sourceId:m.id,
      idempotencyKey:`mission:${userId}:${m.id}:${p.periodKey}`,capDaily:true,
    })
    const seasonXp = await awardSeasonXpInTransaction(client,userId,m.category,m.id,p.periodKey)
    await client.query('COMMIT')
    return { ok:true as const,balance:result.balance,bc:rewardBc,baseBc:p.bc,bonusPercent,bonusBc:rewardBc-p.bc,seasonXp }
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    if (e instanceof EconomyError) return { error:e.message as 'daily_cap' }
    console.error('[claim] failed',e)
    return { error:'server' as const }
  } finally {
    client.release()
  }
}

/* ---------- account sync (snapshots + battle log) ---------- */

export async function syncAccount(userId: string, force = false) {
  const link = await pool.query(`SELECT tag, last_sync_at FROM linked_accounts WHERE "userId"=$1`, [userId])
  const row = link.rows[0]
  if (!row) return { error: 'not_linked' as const }
  if (!force && row.last_sync_at && Date.now() - new Date(row.last_sync_at).getTime() < SYNC_COOLDOWN_MS) {
    return { skipped: true as const }
  }
  const tag = normalizeTag(row.tag)
  const [p, b] = await Promise.all([bsFetch(`/players/%23${tag}`), bsFetch(`/players/%23${tag}/battlelog`)])
  if (!p.ok) return { error: p.status === 429 ? ('rate_limited' as const) : ('unavailable' as const) }
  if (!b.ok) return {error:b.status===429?'rate_limited' as const:'unavailable' as const}
  const d = p.data
  if (!Array.isArray(b.data?.items) || typeof d?.tag!=='string' || normalizeTag(d.tag)!==tag || typeof d.name!=='string' || !['trophies','highestTrophies','expPoints','expLevel','3vs3Victories','soloVictories','duoVictories'].every(k=>Number.isSafeInteger(d[k])&&d[k]>=0)) return {error:'unavailable' as const}
  const victories = Number(d['3vs3Victories'] ?? 0) + Number(d.soloVictories ?? 0) + Number(d.duoVictories ?? 0)
  await pool.query(
    `INSERT INTO snapshots (user_id, tag, trophies, highest_trophies, exp_points, victories) VALUES ($1,$2,$3,$4,$5,$6)`,
    [userId, tag, d.trophies ?? 0, d.highestTrophies ?? 0, d.expPoints ?? 0, victories],
  )
  await pool.query(
    `UPDATE linked_accounts SET name=$2, trophies=$3, "expLevel"=$4, "clubName"=$5, "refreshedAt"=now(), last_sync_at=now(), sync_count=sync_count+1 WHERE "userId"=$1`,
    [userId, d.name ?? tag, d.trophies ?? 0, d.expLevel ?? 0, d.club?.name ?? null],
  )
  let battles = 0
  if (b.ok) {
    for (const it of (b.data.items ?? []) as any[]) {
      const t = String(it.battleTime ?? '')
      const iso = t.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})\.\d+Z$/, '$1-$2-$3T$4:$5:$6Z')
      if (!/^\d{4}-/.test(iso)) continue
      const players = [...(it.battle?.players ?? []), ...(it.battle?.teams ?? []).flat()]
      const me = players.find((x: any) => normalizeTag(x.tag ?? '') === tag)
      const r = await pool.query(
        `INSERT INTO battles (user_id, battle_time, mode, map, brawler, result) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
        [userId, iso, it.event?.mode ?? it.battle?.mode ?? null, it.event?.map ?? null, me?.brawler?.name ?? null, it.battle?.result ?? (it.battle?.rank != null ? `rank ${it.battle.rank}` : null)],
      )
      battles += r.rowCount ?? 0
    }
  }
  return { ok: true as const, battles }
}

/* ---------- achievements ---------- */

export type AchState = 'locked' | 'unlocked' | 'claimed' | 'unavailable'

export async function evaluateAchievements(userId: string, user: { emailVerified: boolean; image?: string | null }) {
  const [globals, st, favs, ledger, claimsAll, periods, rec, profile, activity, link, claimsCycle] = await Promise.all([
    getGlobals(userId),
    pool.query(`SELECT highest_trophies FROM snapshots WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1`, [userId]),
    pool.query(`SELECT count(DISTINCT kind)::int AS kinds, count(*)::int AS n FROM favorites WHERE user_id=$1`, [userId]),
    pool.query(
      `SELECT COALESCE(sum(amount) FILTER (WHERE amount>0 AND source_type IN ('mission','achievement')),0)::int AS earned FROM bc_ledger WHERE user_id=$1`,
      [userId],
    ),
    pool.query(`SELECT count(*)::int AS c FROM mission_claims WHERE user_id=$1`, [userId]),
    getPeriods(),
    pool.query(
      `SELECT count(*)::int AS c FROM (SELECT highest_trophies, lag(highest_trophies) OVER (ORDER BY created_at) p FROM snapshots WHERE user_id=$1) s WHERE p IS NOT NULL AND highest_trophies > p`,
      [userId],
    ),
    pool.query(`SELECT * FROM profiles WHERE user_id=$1`, [userId]),
    pool.query(`SELECT kind, count(*)::int AS c FROM activity WHERE user_id=$1 GROUP BY kind`, [userId]),
    pool.query(`SELECT "linkedAt", sync_count, status FROM linked_accounts WHERE "userId"=$1`, [userId]),
    pool.query(
      `SELECT count(*) FILTER (WHERE mission_id ~ '^(w|m)-')::int AS c FROM mission_claims WHERE user_id=$1`,
      [userId],
    ),
  ])
  const [wk, mo, se] = await Promise.all(
    (['weekly', 'monthly', 'seasonal'] as const).map((c) =>
      pool.query(
        `SELECT COALESCE(sum(amount),0)::int AS s FROM bc_ledger WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement') AND created_at >= ($2::timestamp AT TIME ZONE '${TZ}')`,
        [userId, periods[c].start],
      ),
    ),
  )
  const act = Object.fromEntries(activity.rows.map((r) => [r.kind, r.c])) as Record<string, number>
  const lk = link.rows[0]
  const earned = ledger.rows[0].earned
  const trophies = Math.max(globals.trophiesNow, st.rows[0]?.highest_trophies ?? 0)
  const claims = claimsAll.rows[0].c

  const ladderN = (id: string, start: number, nums: number[], v: number) => {
    const m = id.match(/^(.+)-(\d+)$/)!
    const i = Number(m[2]) - start
    return i >= 0 && i < nums.length ? v >= nums[i] : undefined
  }

  const rule = (id: string): boolean | undefined => {
    switch (id) {
      case 'onboarding-1': return true
      case 'onboarding-2': return user.emailVerified
      case 'onboarding-3': return !!user.image
      case 'onboarding-4': return !!profile.rows[0]
      case 'onboarding-5': return claims >= 1
      case 'onboarding-8': return earned > 0
      case 'onboarding-9': return favs.rows[0].n >= 1
      case 'linking-1': return !!lk
      case 'linking-2': return !!lk && Date.now() - new Date(lk.linkedAt).getTime() >= 7 * 86400000
      case 'linking-6': return (lk?.sync_count ?? 0) >= 10
      case 'ranking-1': return earned > 0
      case 'ranking-6': return wk.rows[0].s > 0
      case 'ranking-7': return mo.rows[0].s > 0
      case 'ranking-8': return se.rows[0].s > 0
      case 'community-1': return globals.friends >= 1
      case 'community-2': return globals.friends >= 3
      case 'community-3': return globals.friends >= 10
      case 'community-8': return profile.rows[0]?.vis_profile === 'public'
      case 'explorer-1': return (act.view_brawler ?? 0) >= 1
      case 'explorer-4': return favs.rows[0].kinds >= 3
      case 'secret-4': return (act.read_legal ?? 0) >= 1
      case 'secret-1': return (act.early_bonus ?? 0) >= 1
    }
    if (id.startsWith('stats-')) {
      const n = Number(id.split('-')[1])
      if (n <= 8) return ladderN(id, 1, [1000, 5000, 10000, 20000, 35000, 50000, 75000, 100000], trophies)
      return ladderN(id, 9, [1, 3, 5, 10, 20, 35, 50], rec.rows[0].c)
    }
    if (id.startsWith('streaks-')) {
      const n = Number(id.split('-')[1])
      return n <= 6 ? ladderN(id, 1, [3, 7, 14, 30, 60, 100], globals.streak) : undefined
    }
    if (id.startsWith('missions-')) {
      const n = Number(id.split('-')[1])
      return n <= 8 ? ladderN(id, 1, [5, 25, 50, 100, 250, 500, 1000, 2000], claims) : ladderN(id, 9, [5, 20, 50, 100], claimsCycle.rows[0].c)
    }
    if (id.startsWith('bc-')) return ladderN(id, 1, [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000], earned)
    return undefined
  }

  const existing = await pool.query('SELECT achievement_id, claimed_at FROM user_achievements WHERE user_id=$1', [userId])
  const have = new Map(existing.rows.map((r) => [r.achievement_id as string, !!r.claimed_at]))
  const out: Record<string, AchState> = {}
  for (const a of ACHIEVEMENTS) {
    if (have.has(a.id)) {
      out[a.id] = have.get(a.id) ? 'claimed' : 'unlocked'
      continue
    }
    const r = rule(a.id)
    if (r === undefined) out[a.id] = 'unavailable'
    else if (r) {
      await pool.query('INSERT INTO user_achievements (user_id, achievement_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, a.id])
      out[a.id] = 'unlocked'
    } else out[a.id] = 'locked'
  }
  return out
}

export async function claimAchievement(userId: string, id: string) {
  const a = ACHIEVEMENTS.find((x) => x.id === id)
  if (!a) return { error:'not_found' as const }
  await ensureMarketSchema()
  const client=await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`bc:${userId}`])
    const bonusPercent=await getEquippedBonus(userId,'event')
    const rewardBc=a.bc+Math.floor((a.bc*bonusPercent)/100)
    const claimed=await client.query(
      `UPDATE user_achievements SET claimed_at=now(),base_bc=$3,bonus_percent=$4
       WHERE user_id=$1 AND achievement_id=$2 AND claimed_at IS NULL RETURNING 1`,
      [userId,id,a.bc,bonusPercent],
    )
    if(!claimed.rowCount){await client.query('ROLLBACK');return {error:'not_ready' as const}}
    const result=await creditInTransaction(client,{
      userId,amount:rewardBc,reason:`Osiągnięcie: ${a.name}`,sourceType:'achievement',sourceId:id,
      idempotencyKey:`achievement:${userId}:${id}`,capDaily:true,
    })
    await client.query('COMMIT')
    return {ok:true as const,balance:result.balance,bc:rewardBc,baseBc:a.bc,bonusPercent,bonusBc:rewardBc-a.bc}
  } catch(e) {
    await client.query('ROLLBACK').catch(()=>{})
    if(e instanceof EconomyError)return {error:e.message as 'daily_cap'}
    console.error('[achievement] claim failed',e)
    return {error:'server' as const}
  } finally {client.release()}
}
