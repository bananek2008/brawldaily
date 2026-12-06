import 'server-only'
import { pool } from '@/lib/db'
import { getUser } from './session'

export type PublicProfile = {
  username: string
  displayName: string
  bio: string
  isMe: boolean
  isFriend: boolean
  balance?: number
  stats?: { name: string; tag: string; trophies: number | null; expLevel: number | null; clubName: string | null; status: string }
  achievements?: { count: number }
  earned?: number
  memberSince: string
  hidden?: boolean
}

export async function loadProfile(slug: string): Promise<PublicProfile | null> {
  const viewer = await getUser()
  const lookup =
    slug === 'me'
      ? viewer
        ? await pool.query('SELECT * FROM profiles WHERE user_id=$1', [viewer.id])
        : { rows: [] as any[] }
      : await pool.query('SELECT * FROM profiles WHERE username=$1', [slug.toLowerCase()])
  const p = lookup.rows[0]
  if (!p) return null
  const isMe = viewer?.id === p.user_id
  let isFriend = false
  if (viewer && !isMe) {
    const f = await pool.query(
      `SELECT 1 FROM friendships WHERE status='accepted' AND ((requester=$1 AND addressee=$2) OR (requester=$2 AND addressee=$1))`,
      [viewer.id, p.user_id],
    )
    isFriend = !!f.rowCount
    const blocked = await pool.query(`SELECT 1 FROM friendships WHERE status='blocked' AND requester=$2 AND addressee=$1`, [viewer.id, p.user_id])
    if (blocked.rowCount) return null
  }
  const can = (v: string) => isMe || v === 'public' || (v === 'friends' && isFriend)
  const base = { username: p.username, displayName: p.display_name, bio: p.bio, isMe, isFriend, memberSince: new Date(p.created_at).toISOString() }
  if (!can(p.vis_profile)) return { ...base, displayName: 'Profil prywatny', bio: '', hidden: true }
  const out: PublicProfile = { ...base }
  if (can(p.vis_bc)) {
    const r = await pool.query(
      `SELECT COALESCE(sum(amount),0)::int AS b, COALESCE(sum(amount) FILTER (WHERE amount>0 AND source_type IN ('mission','achievement')),0)::int AS e FROM bc_ledger WHERE user_id=$1`,
      [p.user_id],
    )
    out.balance = r.rows[0].b
    out.earned = r.rows[0].e
  }
  if (can(p.vis_stats)) {
    const r = await pool.query(`SELECT name, tag, trophies, "expLevel", "clubName", status FROM linked_accounts WHERE "userId"=$1`, [p.user_id])
    if (r.rows[0]) out.stats = { ...r.rows[0], expLevel: r.rows[0].expLevel }
  }
  if (can(p.vis_achievements)) {
    const r = await pool.query('SELECT count(*)::int AS c FROM user_achievements WHERE user_id=$1', [p.user_id])
    out.achievements = { count: r.rows[0].c }
  }
  return out
}
