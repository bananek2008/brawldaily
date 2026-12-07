import 'server-only'
import { pool } from '@/lib/db'
import { getUser } from './session'
import { ensureMarketSchema } from './market'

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
  loadout?: { pins: { name: string; emoji: string }[]; sprays: { name: string; emoji: string }[]; badges: {name:string;emoji:string}[]; collectibles:{name:string;emoji:string}[]; profileIcon: { name: string; emoji: string } | null; title: { name: string; emoji: string } | null; frame:{name:string;emoji:string}|null; theme:{name:string;emoji:string}|null; effect:{name:string;emoji:string}|null }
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
  await ensureMarketSchema()
  const equipped = await pool.query(
    `SELECT
      COALESCE((SELECT json_agg(json_build_object('name',i.name,'emoji',i.emoji)) FROM unnest(l.pin_ids) x(id) JOIN market_items i ON i.id=x.id),'[]'::json) AS pins,
      COALESCE((SELECT json_agg(json_build_object('name',i.name,'emoji',i.emoji)) FROM unnest(l.spray_ids) x(id) JOIN market_items i ON i.id=x.id),'[]'::json) AS sprays,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji) FROM market_items i WHERE i.id=l.profile_icon_id) AS profile_icon,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji) FROM market_items i WHERE i.id=l.title_id) AS title,
      COALESCE((SELECT json_agg(json_build_object('name',i.name,'emoji',i.emoji)) FROM unnest(l.badge_ids) x(id) JOIN market_items i ON i.id=x.id),'[]'::json) AS badges,\n      COALESCE((SELECT json_agg(json_build_object('name',i.name,'emoji',i.emoji)) FROM unnest(l.collectible_ids) x(id) JOIN market_items i ON i.id=x.id),'[]'::json) AS collectibles,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji) FROM market_items i WHERE i.id=l.profile_frame_id) AS frame,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji) FROM market_items i WHERE i.id=l.profile_theme_id) AS theme,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji) FROM market_items i WHERE i.id=l.effect_id) AS effect
      FROM market_loadouts l WHERE l.user_id=$1`, [p.user_id],
  )
  if (equipped.rows[0]) out.loadout = { pins: equipped.rows[0].pins, sprays: equipped.rows[0].sprays, profileIcon: equipped.rows[0].profile_icon, title: equipped.rows[0].title, badges:equipped.rows[0].badges, collectibles:equipped.rows[0].collectibles, frame:equipped.rows[0].frame, theme:equipped.rows[0].theme, effect:equipped.rows[0].effect }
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
