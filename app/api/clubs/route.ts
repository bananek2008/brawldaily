import { bsFetch, normalizeTag, TAG_RE } from '@/lib/brawlstars'
import { json, withUser } from '@/lib/server/api'

export const GET = withUser(async (_user, request) => {
  const rawTag = new URL(request.url).searchParams.get('tag') ?? ''
  if (!rawTag.trim()) return json({ requiresTag: true })
  const tag = normalizeTag(rawTag)
  if (!TAG_RE.test(tag)) return json({ error: 'invalid_tag' }, 400)

  const result = await bsFetch<any>(`/clubs/%23${tag}`, 60)
  if (!result.ok) {
    if (result.status === 404) return json({ error: 'club_not_found' }, 404)
    if (result.status === 429) return json({ error: 'brawl_api_rate_limited' }, 429)
    return json({ error: 'brawl_api_unavailable' }, 503)
  }
  return json({ tag, club: result.data })
})
