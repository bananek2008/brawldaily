import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { getBrawlers } from '@/lib/server/catalog'
import { ensureBrawlerAssetsSchema, getBrawlerAssetMap } from '@/lib/server/brawler-assets'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'

function catalogItems(brawlers: NonNullable<Awaited<ReturnType<typeof getBrawlers>>>) {
  return brawlers.flatMap((b) => [
    { key: `brawler:${b.id}`, brawlerId: b.id, brawlerName: b.name, type: 'brawler', label: b.name, fallback: '🥊' },
    ...b.gadgets.map((x) => ({ key: `gadget:${b.id}:${x.id}`, brawlerId: b.id, brawlerName: b.name, type: 'gadget', label: x.name, fallback: '🧰' })),
    ...(b.gears ?? []).map((x) => ({ key: `gear:${b.id}:${x.id}`, brawlerId: b.id, brawlerName: b.name, type: 'gear', label: x.name, fallback: '⚙️' })),
    ...b.starPowers.map((x) => ({ key: `star_power:${b.id}:${x.id}`, brawlerId: b.id, brawlerName: b.name, type: 'star_power', label: x.name, fallback: '⭐' })),
    { key: `hypercharge:${b.id}`, brawlerId: b.id, brawlerName: b.name, type: 'hypercharge', label: 'Hiperdoładowanie', fallback: '⚡' },
  ])
}

export async function GET(req: Request) {
  const user = await getUser()
  if (!user || !isAdminEmail(user.email)) return json({ error: 'forbidden' }, 403)
  const brawlers = await getBrawlers()
  if (!brawlers) return json({ error: 'catalog_unavailable' }, 503)
  const requestedId = new URL(req.url).searchParams.get('brawlerId')
  const selectedId = requestedId && brawlers.some((b) => String(b.id) === requestedId) ? Number(requestedId) : brawlers[0]?.id
  const selectedItems = catalogItems(brawlers).filter((item) => item.brawlerId === selectedId)
  const assets = await getBrawlerAssetMap(selectedItems.map((item) => item.key))
  const items = selectedItems.map((item) => {
    const saved = assets[item.key]
    return { ...item, label: saved?.label || item.label, emoji: saved?.emoji || item.fallback, imageDataUrl: saved?.image_data_url ?? null }
  })
  return json({ brawlers: brawlers.map(({ id, name }) => ({ id, name })), items })
}

export async function POST(req: Request) {
  const user = await getUser()
  if (!user || !isAdminEmail(user.email)) return json({ error: 'forbidden' }, 403)
  const input = await body<{ assetKey?: string; emoji?: string; label?: string; imageDataUrl?: string | null }>(req)
  const brawlers = await getBrawlers()
  if (!brawlers) return json({ error: 'catalog_unavailable' }, 503)
  const item = catalogItems(brawlers).find((x) => x.key === input.assetKey)
  if (!item) return json({ error: 'invalid_asset' }, 400)
  const emoji = String(input.emoji ?? item.fallback).trim().slice(0, 16) || item.fallback
  const label = item.type === 'hypercharge' ? String(input.label ?? '').trim().slice(0, 80) || 'Hiperdoładowanie' : item.label
  const imageDataUrl = input.imageDataUrl ?? null
  if (imageDataUrl && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(imageDataUrl) || imageDataUrl.length > 1_300_000)) {
    return json({ error: 'invalid_image' }, 400)
  }
  await ensureBrawlerAssetsSchema()
  await pool.query(`INSERT INTO brawler_assets(asset_key,emoji,image_data_url,label) VALUES($1,$2,$3,$4)
    ON CONFLICT(asset_key) DO UPDATE SET emoji=EXCLUDED.emoji,image_data_url=EXCLUDED.image_data_url,label=EXCLUDED.label,updated_at=now()`,
    [item.key, emoji, imageDataUrl, label])
  await audit(user.email, 'brawler_asset_update', { assetKey: item.key, hasImage: !!imageDataUrl })
  return json({ ok: true })
}
