import { getBrawlers } from '@/lib/server/catalog'
import { getBrawlerAssetMap } from '@/lib/server/brawler-assets'
import { json, withUser } from '@/lib/server/api'

export const GET = withUser(async (_user, request) => {
  const brawlers = await getBrawlers()
  if (!brawlers) return json({ error: 'brawl_api_unavailable' }, 503)

  const requestedId = new URL(request.url).searchParams.get('id')
  if (requestedId) {
    if (!/^\d{1,6}$/.test(requestedId)) return json({ error: 'invalid_brawler_id' }, 400)
    const brawler = brawlers.find((item) => String(item.id) === requestedId)
    if (!brawler) return json({ error: 'brawler_not_found' }, 404)

    const keys = [
      `brawler:${brawler.id}`,
      `hypercharge:${brawler.id}`,
      ...brawler.gadgets.map((item) => `gadget:${brawler.id}:${item.id}`),
      ...(brawler.gears ?? []).map((item) => `gear:${brawler.id}:${item.id}`),
      ...brawler.starPowers.map((item) => `star_power:${brawler.id}:${item.id}`),
    ]
    const assets = await getBrawlerAssetMap(keys)
    return json({ brawler, assets })
  }

  const keys = brawlers.flatMap((brawler) => [
    `brawler:${brawler.id}`,
    `hypercharge:${brawler.id}`,
    ...brawler.gadgets.map((item) => `gadget:${brawler.id}:${item.id}`),
    ...(brawler.gears ?? []).map((item) => `gear:${brawler.id}:${item.id}`),
    ...brawler.starPowers.map((item) => `star_power:${brawler.id}:${item.id}`),
  ])
  const assets = await getBrawlerAssetMap(keys)
  return json({ brawlers, assets })
})
