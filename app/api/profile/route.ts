import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { audit, ensureProfile } from '@/lib/server/session'

const VIS = ['public', 'friends', 'private']
const USERNAME = /^[a-z0-9_]{3,20}$/
const COOLDOWN_DAYS = 14

export const GET = withUser(async (user) => json({ profile: await ensureProfile(user) }))

export const PATCH = withUser(async (user, req) => {
  const b = await body<Record<string, string>>(req)
  const cur = await ensureProfile(user)
  const sets: string[] = []
  const vals: unknown[] = [user.id]
  const add = (col: string, v: unknown) => {
    vals.push(v)
    sets.push(`${col}=$${vals.length}`)
  }

  if (b.displayName !== undefined) {
    const v = String(b.displayName).trim()
    if (v.length < 2 || v.length > 40) return json({ error: 'display_name' }, 400)
    add('display_name', v)
  }
  if (b.bio !== undefined) {
    const v = String(b.bio).trim()
    if (v.length > 200) return json({ error: 'bio' }, 400)
    add('bio', v)
  }
  for (const [k, col] of [['visProfile', 'vis_profile'], ['visBc', 'vis_bc'], ['visStats', 'vis_stats'], ['visAchievements', 'vis_achievements']] as const) {
    if (b[k] !== undefined) {
      if (!VIS.includes(b[k])) return json({ error: 'visibility' }, 400)
      add(col, b[k])
    }
  }
  if (b.username !== undefined && b.username.toLowerCase() !== cur.username) {
    const v = String(b.username).trim().toLowerCase()
    if (!USERNAME.test(v)) return json({ error: 'username_format' }, 400)
    if (cur.username_changed_at && Date.now() - new Date(cur.username_changed_at).getTime() < COOLDOWN_DAYS * 86400000) {
      return json({ error: 'username_cooldown' }, 429)
    }
    const taken = await pool.query('SELECT 1 FROM profiles WHERE username=$1', [v])
    if (taken.rowCount) return json({ error: 'username_taken' }, 409)
    add('username', v)
    add('username_changed_at', new Date())
    await audit(user.id, 'username_change', { from: cur.username, to: v })
  }
  if (!sets.length) return json({ profile: cur })
  const r = await pool.query(`UPDATE profiles SET ${sets.join(', ')} WHERE user_id=$1 RETURNING *`, vals)
  return json({ profile: r.rows[0] })
})
