import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { recordActivity } from '@/lib/server/session'

const KINDS = new Set(['daily_bonus', 'read_guide', 'read_legal', 'view_brawler'])

export const POST = withUser(async (user, req) => {
  const { kind } = await body<{ kind?: string }>(req)
  if (!kind || !KINDS.has(kind)) return json({ error: 'invalid' }, 400)
  await recordActivity(user.id, kind)
  if (kind === 'daily_bonus') {
    const early = await pool.query(`SELECT (now() AT TIME ZONE 'Europe/Warsaw')::time < time '00:15' AS e`)
    if (early.rows[0].e) await recordActivity(user.id, 'early_bonus')
  }
  return json({ ok: true })
})
