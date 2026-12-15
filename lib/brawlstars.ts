import 'server-only'

const BASE = process.env.BRAWLSTARS_API_BASE ?? 'https://bsproxy.royaleapi.dev/v1'

export const TAG_RE = /^[0289PYLQGRJCUV]{3,15}$/

export function normalizeTag(input: string) {
  return input.trim().toUpperCase().replace(/O/g, '0').replace(/^#*/, '')
}

export type BsPlayer = {
  tag: string
  name: string
  trophies: number
  expLevel: number
  clubName: string | null
}

export type LookupResult =
  | { ok: true; player: BsPlayer }
  | { ok: false; reason: 'invalid' | 'not_found' | 'unavailable' | 'rate_limited' }

export async function lookupPlayer(rawTag: string): Promise<LookupResult> {
  const tag = normalizeTag(rawTag)
  if (!TAG_RE.test(tag)) return { ok: false, reason: 'invalid' }
  const key = process.env.BRAWLSTARS_API_KEY?.replace(/\s+/g, '')
  if (!key) return { ok: false, reason: 'unavailable' }

  try {
    const res = await fetch(`${BASE}/players/%23${tag}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (res.status === 404) return { ok: false, reason: 'not_found' }
    if (res.status === 429) return { ok: false, reason: 'rate_limited' }
    if (!res.ok) {
      console.error('[brawlstars] API error', res.status, await res.text().catch(() => ''))
      return { ok: false, reason: 'unavailable' }
    }
    const data = await res.json()
    if (!data || typeof data.tag !== 'string' || normalizeTag(data.tag)!==tag || typeof data.name!=='string' || !Number.isSafeInteger(data.trophies) || data.trophies<0 || !Number.isSafeInteger(data.expLevel) || data.expLevel<0) return {ok:false,reason:'unavailable'}
    return {
      ok: true,
      player: {
        tag,
        name: String(data.name ?? tag),
        trophies: Number(data.trophies ?? 0),
        expLevel: Number(data.expLevel ?? 0),
        clubName: data.club?.name ?? null,
      },
    }
  } catch (err) {
    console.error('[brawlstars] request failed', err)
    return { ok: false, reason: 'unavailable' }
  }
}

export async function bsFetch<T = any>(path: string, revalidate = 0): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  const key = process.env.BRAWLSTARS_API_KEY?.replace(/\s+/g, '')
  if (!key) return { ok: false, status: 503 }
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      ...(revalidate > 0 ? { next: { revalidate } } : { cache: 'no-store' as const }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return { ok: false, status: res.status }
    return { ok: true, data: (await res.json()) as T }
  } catch {
    return { ok: false, status: 503 }
  }
}
