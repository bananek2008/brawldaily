import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { rateLimit } from '@/lib/server/session'

export const GET = withUser(async (user) => {
  const r = await pool.query(
    `SELECT f.id, f.status, f.requester, f.addressee, f.created_at,
            p.username, p.display_name, p.vis_profile
     FROM friendships f
     JOIN profiles p ON p.user_id = CASE WHEN f.requester=$1 THEN f.addressee ELSE f.requester END
     WHERE f.requester=$1 OR f.addressee=$1
     ORDER BY f.created_at DESC`,
    [user.id],
  )
  const rows = r.rows
  return json({
    friends: rows.filter((x) => x.status === 'accepted'),
    incoming: rows.filter((x) => x.status === 'pending' && x.addressee === user.id),
    outgoing: rows.filter((x) => x.status === 'pending' && x.requester === user.id),
    blocked: rows.filter((x) => x.status === 'blocked' && x.requester === user.id),
  })
})

export const POST = withUser(async (user, req) => {
  if (!rateLimit(`friends:${user.id}`, 30, 60_000)) return json({ error: 'rate_limited' }, 429)
  const b = await body<{ action?: string; username?: string; id?: number }>(req)
  const username = (b.username ?? '').trim().toLowerCase()

  const target = async () => {
    const r = await pool.query('SELECT user_id FROM profiles WHERE username=$1', [username])
    return r.rows[0]?.user_id as string | undefined
  }

  switch (b.action) {
    case 'request': {
      const t = await target()
      // identical response whether or not the account exists, so usernames cannot be enumerated
      if (!t || t === user.id) return json({ ok: true })
      const blocked = await pool.query(
        `SELECT 1 FROM friendships WHERE status='blocked' AND ((requester=$1 AND addressee=$2) OR (requester=$2 AND addressee=$1))`,
        [user.id, t],
      )
      if (blocked.rowCount) return json({ ok: true })
      const rev = await pool.query(`SELECT id FROM friendships WHERE requester=$2 AND addressee=$1 AND status='pending'`, [user.id, t])
      if (rev.rows[0]) await pool.query(`UPDATE friendships SET status='accepted' WHERE id=$1`, [rev.rows[0].id])
      else await pool.query(`INSERT INTO friendships (requester, addressee) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [user.id, t])
      return json({ ok: true })
    }
    case 'accept':
      await pool.query(`UPDATE friendships SET status='accepted' WHERE id=$1 AND addressee=$2 AND status='pending'`, [b.id, user.id])
      return json({ ok: true })
    case 'decline':
    case 'remove':
    case 'unblock':
      await pool.query(`DELETE FROM friendships WHERE id=$1 AND (requester=$2 OR addressee=$2)`, [b.id, user.id])
      return json({ ok: true })
    case 'block': {
      const t = await target()
      if (!t || t === user.id) return json({ ok: true })
      await pool.query(`DELETE FROM friendships WHERE (requester=$1 AND addressee=$2) OR (requester=$2 AND addressee=$1)`, [user.id, t])
      await pool.query(`INSERT INTO friendships (requester, addressee, status) VALUES ($1,$2,'blocked')`, [user.id, t])
      return json({ ok: true })
    }
    default:
      return json({ error: 'invalid' }, 400)
  }
})
