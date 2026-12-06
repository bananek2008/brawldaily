import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { rateLimit } from '@/lib/server/session'

export const GET = withUser(async (user) => {
  const r = await pool.query('SELECT id, target_type, target_id, reason, status, resolution, created_at FROM reports WHERE reporter=$1 ORDER BY id DESC LIMIT 50', [user.id])
  return json({ items: r.rows })
})

export const POST = withUser(async (user, req) => {
  if (!rateLimit(`report:${user.id}`, 5, 3_600_000)) return json({ error: 'rate_limited' }, 429)
  const b = await body<{ targetType?: string; targetId?: string; reason?: string }>(req)
  const reason = (b.reason ?? '').trim()
  if (!['profile', 'user', 'other', 'appeal'].includes(b.targetType ?? '') || !b.targetId || b.targetId.length > 60 || reason.length < 10 || reason.length > 1000) {
    return json({ error: 'invalid' }, 400)
  }
  await pool.query('INSERT INTO reports (reporter, target_type, target_id, reason) VALUES ($1,$2,$3,$4)', [user.id, b.targetType, b.targetId.trim(), reason])
  return json({ ok: true })
})
