import { getRotation } from '@/lib/server/catalog'
import { json, withUser } from '@/lib/server/api'

export const GET = withUser(async () => {
  const rotation = await getRotation()
  if (!rotation) return json({ error: 'brawl_api_unavailable' }, 503)
  return json({ rotation })
})
