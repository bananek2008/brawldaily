import { pool } from '@/lib/db'
import { json } from '@/lib/server/api'
import { getPeriods } from '@/lib/server/engine'
import { ensureTesterSchema, getUser } from '@/lib/server/session'

const SCOPES = ['global', 'friends', 'weekly', 'monthly', 'seasonal'] as const

export async function GET(req: Request) {
  const scope = (new URL(req.url).searchParams.get('scope') ?? 'global') as (typeof SCOPES)[number]
  if (!SCOPES.includes(scope)) return json({ error: 'invalid' }, 400)
  const user = await getUser()
  if (scope === 'friends' && !user) return json({ error: 'auth' }, 401)
  await ensureTesterSchema()
  const periods = await getPeriods()
  const start = scope === 'weekly' ? periods.weekly.start : scope === 'monthly' ? periods.monthly.start : scope === 'seasonal' ? periods.seasonal.start : '1970-01-01 00:00:00'
  const params: unknown[] = [start]
  let friendFilter = ''
  if (scope === 'friends' && user) {
    params.push(user.id)
    friendFilter = `AND (l.user_id = $2 OR l.user_id IN (SELECT CASE WHEN requester=$2 THEN addressee ELSE requester END FROM friendships WHERE status='accepted' AND (requester=$2 OR addressee=$2)))`
  }
  const r = await pool.query(`
    SELECT p.username, p.display_name, l.user_id, sum(l.amount)::int AS score, max(l.created_at) AS reached_at
    FROM bc_ledger l JOIN profiles p ON p.user_id = l.user_id
    WHERE l.amount > 0 AND l.source_type IN ('mission','achievement')
      AND l.created_at >= ($1::timestamp AT TIME ZONE 'Europe/Warsaw')
      AND p.vis_profile <> 'private'
      AND NOT EXISTS (SELECT 1 FROM tester_accounts ta WHERE ta.user_id=l.user_id)
      ${friendFilter}
    GROUP BY p.username, p.display_name, l.user_id
    ORDER BY score DESC, reached_at ASC, md5(l.user_id) ASC LIMIT 100
  `, params)
  const items = r.rows.map((x, i) => ({ rank: i + 1, username: x.username, displayName: x.display_name, score: x.score, me: x.user_id === user?.id }))
  return json({ scope, items, periodStart: scope === 'global' ? null : start })
}
