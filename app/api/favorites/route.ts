import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'

const KINDS = new Set(['brawler', 'mode', 'map', 'club', 'mission', 'achievement'])

export const GET = withUser(async (user) => {
  const r = await pool.query('SELECT kind, item_id, label FROM favorites WHERE user_id=$1 ORDER BY created_at DESC', [user.id])
  return json({ items: r.rows })
})

export const POST = withUser(async (user, req) => {
  const b = await body<{ kind?: string; itemId?: string; label?: string }>(req)
  if (!b.kind || !KINDS.has(b.kind) || !b.itemId || !b.label || b.itemId.length > 80 || b.label.length > 120) return json({ error: 'invalid' }, 400)
  const count = await pool.query('SELECT count(*)::int AS c FROM favorites WHERE user_id=$1', [user.id])
  if (count.rows[0].c >= 500) return json({ error: 'limit' }, 429)
  await pool.query('INSERT INTO favorites (user_id, kind, item_id, label) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [user.id, b.kind, b.itemId, b.label])
  return json({ ok: true })
})

export const DELETE = withUser(async (user, req) => {
  const b = await body<{ kind?: string; itemId?: string }>(req)
  await pool.query('DELETE FROM favorites WHERE user_id=$1 AND kind=$2 AND item_id=$3', [user.id, b.kind, b.itemId])
  return json({ ok: true })
})
