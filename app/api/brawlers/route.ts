import { json } from '@/lib/server/api'
import { getBrawlers } from '@/lib/server/catalog'
import { getBrawlerAssetMap } from '@/lib/server/brawler-assets'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const brawlers = await getBrawlers()
  if (!brawlers) return json({ error: 'catalog_unavailable' }, 503)

  const requestedId = new URL(req.url).searchParams.get('id')
  const listingKeys = brawlers.map((brawler) => `brawler:${brawler.id}`)
  const listingAssets = await getBrawlerAssetMap(listingKeys)
  const list = brawlers.map((brawler) => ({
    id: brawler.id,
    name: brawler.name,
    gadgetsCount: brawler.gadgets.length,
    gearsCount: (brawler.gears ?? []).length,
    starPowersCount: brawler.starPowers.length,
    asset: listingAssets[`brawler:${brawler.id}`] ?? null,
  }))

  if (!requestedId) return json({ brawlers: list, selected: null })
  if (!/^\d{1,6}$/.test(requestedId)) return json({ error: 'invalid_brawler_id' }, 400)

  const selected = brawlers.find((brawler) => String(brawler.id) === requestedId)
  if (!selected) return json({ error: 'brawler_not_found' }, 404)

  const assetKeys = [
    `brawler:${selected.id}`,
    `hypercharge:${selected.id}`,
    ...selected.gadgets.map((item) => `gadget:${selected.id}:${item.id}`),
    ...(selected.gears ?? []).map((item) => `gear:${selected.id}:${item.id}`),
    ...selected.starPowers.map((item) => `star_power:${selected.id}:${item.id}`),
  ]
  const assets = await getBrawlerAssetMap(assetKeys)

  return json({
    brawlers: list,
    selected: {
      ...selected,
      assets,
      hypercharge: assets[`hypercharge:${selected.id}`] ?? null,
    },
  })
}
