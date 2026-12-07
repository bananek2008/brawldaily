import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { ensureMarketSchema } from '@/lib/server/market'

type LoadoutInput = { pinIds?: unknown; sprayIds?: unknown; profileIconId?: unknown; titleId?: unknown }
const validIds = (v: unknown) => Array.isArray(v) && v.length <= 3 && v.every((x) => typeof x === 'string' && x.length <= 100) && new Set(v).size === v.length

export const GET = withUser(async (user) => {
  await ensureMarketSchema()
  const [items, loadout] = await Promise.all([
    pool.query(`SELECT i.id,i.name,i.description,i.category,i.rarity,i.image_url,i.emoji,p.purchased_at
      FROM market_purchases p JOIN market_items i ON i.id=p.item_id
      WHERE p.user_id=$1 ORDER BY p.purchased_at DESC`, [user.id]),
    pool.query('SELECT pin_ids,spray_ids,profile_icon_id,title_id FROM market_loadouts WHERE user_id=$1', [user.id]),
  ])
  const equipped = loadout.rows[0] ?? { pin_ids: [], spray_ids: [], profile_icon_id: null, title_id: null }
  return json({ items: items.rows, equipped: { pinIds: equipped.pin_ids ?? [], sprayIds: equipped.spray_ids ?? [], profileIconId: equipped.profile_icon_id, titleId: equipped.title_id } })
})

export const PATCH = withUser(async (user, req) => {
  await ensureMarketSchema()
  const input = await body<LoadoutInput>(req)
  const pinIds = input.pinIds === undefined ? null : input.pinIds
  const sprayIds = input.sprayIds === undefined ? null : input.sprayIds
  const iconId = input.profileIconId === undefined ? null : input.profileIconId
  const titleId = input.titleId === undefined ? null : input.titleId
  if (pinIds !== null && !validIds(pinIds)) return json({ error: 'invalid_pins' }, 400)
  if (sprayIds !== null && !validIds(sprayIds)) return json({ error: 'invalid_sprays' }, 400)
  if (iconId !== null && iconId !== '' && typeof iconId !== 'string') return json({ error: 'invalid_icon' }, 400)
  if (titleId !== null && titleId !== '' && typeof titleId !== 'string') return json({ error: 'invalid_title' }, 400)

  const current = await pool.query('SELECT pin_ids,spray_ids,profile_icon_id,title_id FROM market_loadouts WHERE user_id=$1', [user.id])
  const old = current.rows[0] ?? { pin_ids: [], spray_ids: [], profile_icon_id: null, title_id: null }
  const nextPins = pinIds ?? old.pin_ids ?? []
  const nextSprays = sprayIds ?? old.spray_ids ?? []
  const nextIcon = iconId === null ? old.profile_icon_id : (iconId || null)
  const nextTitle = titleId === null ? old.title_id : (titleId || null)
  const ids = [...nextPins, ...nextSprays, ...(nextIcon ? [nextIcon] : []), ...(nextTitle ? [nextTitle] : [])]
  if (ids.length) {
    const owned = await pool.query('SELECT i.id,i.category FROM market_purchases p JOIN market_items i ON i.id=p.item_id WHERE p.user_id=$1 AND i.id=ANY($2::text[])', [user.id, ids])
    if (owned.rowCount !== ids.length) return json({ error: 'not_owned' }, 403)
    const categoryById = new Map(owned.rows.map((r) => [r.id, r.category]))
    if (nextPins.some((id: string) => categoryById.get(id) !== 'pin') ||
        nextSprays.some((id: string) => categoryById.get(id) !== 'spray') ||
        (nextIcon && categoryById.get(nextIcon) !== 'profile_icon') ||
        (nextTitle && categoryById.get(nextTitle) !== 'title')) return json({ error: 'wrong_category' }, 400)
  }
  await pool.query(`INSERT INTO market_loadouts(user_id,pin_ids,spray_ids,profile_icon_id,title_id)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id) DO UPDATE SET
    pin_ids=EXCLUDED.pin_ids,spray_ids=EXCLUDED.spray_ids,profile_icon_id=EXCLUDED.profile_icon_id,
    title_id=EXCLUDED.title_id,updated_at=now()`, [user.id,nextPins,nextSprays,nextIcon,nextTitle])
  return json({ ok: true, equipped: { pinIds: nextPins, sprayIds: nextSprays, profileIconId: nextIcon, titleId: nextTitle } })
})
