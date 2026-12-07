import 'server-only'
import { pool } from '@/lib/db'
import { getUser, ensureTesterSchema, isTesterUser } from './session'
import { ensureMarketSchema } from './market'
import { ensureSeasonFeaturesSchema } from './seasons-features'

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
  loadout?: { pins: { name: string; emoji: string; image_url:string|null }[]; sprays: { name: string; emoji: string; image_url:string|null }[]; profileIcon: { name: string; emoji: string; image_url:string|null } | null; title: { name: string; emoji: string; image_url:string|null } | null; theme:{name:string;emoji:string;image_url:string|null}|null; seasonCosmetics:{slot:string;name:string;description:string;category:string;rarity:string;image_url:string|null}[] }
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
  await ensureTesterSchema()
  const tester = await isTesterUser(p.user_id)
  if (tester.tester && !isMe) return null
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
  await ensureSeasonFeaturesSchema()
  const equipped = await pool.query(
    `SELECT
      COALESCE((SELECT json_agg(json_build_object('name',i.name,'emoji',i.emoji,'image_url',i.image_url)) FROM unnest(l.pin_ids) x(id) JOIN market_items i ON i.id=x.id),'[]'::json) AS pins,
      COALESCE((SELECT json_agg(json_build_object('name',i.name,'emoji',i.emoji,'image_url',i.image_url)) FROM unnest(l.spray_ids) x(id) JOIN market_items i ON i.id=x.id),'[]'::json) AS sprays,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji,'image_url',i.image_url) FROM market_items i WHERE i.id=l.profile_icon_id) AS profile_icon,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji,'image_url',i.image_url) FROM market_items i WHERE i.id=l.title_id) AS title,
      (SELECT json_build_object('name',i.name,'emoji',i.emoji,'image_url',i.image_url) FROM market_items i WHERE i.id=l.profile_theme_id AND i.category='profile_theme') AS theme
      FROM market_loadouts l WHERE l.user_id=$1`, [p.user_id],
  )
  const seasonCosmetics=await pool.query(`SELECT l.slot,c.name,c.description,c.category,c.rarity,c.image_url FROM season_cosmetic_loadouts l JOIN season_cosmetics c ON c.id=l.cosmetic_id JOIN season_entitlements e ON e.cosmetic_id=c.id AND e.user_id=l.user_id WHERE l.user_id=$1 ORDER BY l.slot`,[p.user_id])
  if (equipped.rows[0]||seasonCosmetics.rowCount) out.loadout = { pins: equipped.rows[0]?.pins??[], sprays: equipped.rows[0]?.sprays??[], profileIcon: equipped.rows[0]?.profile_icon??null, title: equipped.rows[0]?.title??null, theme:equipped.rows[0]?.theme??null, seasonCosmetics:seasonCosmetics.rows }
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
