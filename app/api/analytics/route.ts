import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'

export const GET = withUser(async (user, req) => {
  const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get('days') ?? 30) || 30))
  const [snaps, modes, brawlers, totals, claims, active] = await Promise.all([
    pool.query(
      `SELECT trophies, highest_trophies, victories, created_at FROM snapshots WHERE user_id=$1 AND created_at >= now() - ($2 || ' days')::interval ORDER BY created_at`,
      [user.id, String(days)],
    ),
    pool.query(`SELECT COALESCE(mode,'?') AS k, count(*)::int AS c FROM battles WHERE user_id=$1 AND battle_time >= now() - ($2 || ' days')::interval GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [user.id, String(days)]),
    pool.query(`SELECT COALESCE(brawler,'?') AS k, count(*)::int AS c FROM battles WHERE user_id=$1 AND battle_time >= now() - ($2 || ' days')::interval GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [user.id, String(days)]),
    pool.query(`SELECT count(*)::int AS battles, min(battle_time) AS first, max(battle_time) AS last FROM battles WHERE user_id=$1 AND battle_time >= now() - ($2 || ' days')::interval`, [user.id, String(days)]),
    pool.query(`SELECT count(*)::int AS c, COALESCE(sum(bc),0)::int AS bc FROM mission_claims WHERE user_id=$1 AND claimed_at >= now() - ($2 || ' days')::interval`, [user.id, String(days)]),
    pool.query(`SELECT count(DISTINCT day)::int AS c FROM activity WHERE user_id=$1 AND kind='login' AND day >= (now() - ($2 || ' days')::interval)::date`, [user.id, String(days)]),
  ])
  return json({
    days,
    snapshots: snaps.rows,
    modes: modes.rows,
    brawlers: brawlers.rows,
    battles: totals.rows[0],
    claims: claims.rows[0],
    activeDays: active.rows[0].c,
  })
})
