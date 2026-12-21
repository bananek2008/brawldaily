import { json } from '@/lib/server/api'
import { bsFetch, normalizeTag, TAG_RE } from '@/lib/brawlstars'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const rawTag = new URL(req.url).searchParams.get('tag') ?? ''
  if (!rawTag.trim()) return json({ requiresTag: true, club: null })
  const tag = normalizeTag(rawTag)
  if (!TAG_RE.test(tag)) return json({ error: 'invalid_club_tag' }, 400)

  const result = await bsFetch<any>(`/clubs/%23${tag}`, 60)
  if (!result.ok) {
    if (result.status === 404) return json({ error: 'club_not_found' }, 404)
    if (result.status === 429) return json({ error: 'rate_limited' }, 429)
    return json({ error: 'club_unavailable' }, 503)
  }

  return json({ tag, club: result.data })
}
