'use client'

import useSWR, { mutate as globalMutate } from 'swr'

export const fetcher = async (url: string) => {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store' })
  if (res.status === 401) return { authenticated: false, error: 'auth' }
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

export async function send<T = any>(url: string, method: string, data?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
    credentials: 'include',
    cache: 'no-store',
  })
  return { ok: res.ok, status: res.status, data: (await res.json().catch(() => ({}))) as T }
}

export function refreshAll() {
  void globalMutate(() => true)
}

export type Me = {
  authenticated: boolean
  user?: { id: string; name: string; email: string; emailVerified: boolean }
  profile?: { username: string; display_name: string; bio: string; vis_profile: string; vis_bc: string; vis_stats: string; vis_achievements: string; username_changed_at: string | null }
  balance?: number
  isAdmin?: boolean
}

export function useMe() {
  return useSWR<Me>('/api/me', fetcher, { revalidateOnMount: true, revalidateOnFocus: true, revalidateOnReconnect: true, refreshInterval: 15000, focusThrottleInterval: 3000, dedupingInterval: 2000 })
}

export type ProgressItem = { id: string; value: number; target: number; state: string; periodKey: string; bc: number; unlockAt?: string }
export type ProgressData = {
  authenticated?: boolean
  items: Record<string, ProgressItem>
  globals: { trophiesNow: number; streak: number; friends: number; linked: boolean; lastSyncAt: string | null }
  periods: Record<string, { start: string; end: string | null; key: string }>
}

export function useProgress(enabled = true) {
  return useSWR<ProgressData>(enabled ? '/api/missions/progress' : null, fetcher, { revalidateOnMount: true, revalidateOnFocus: true, revalidateOnReconnect: true, refreshInterval: 15000, focusThrottleInterval: 3000, dedupingInterval: 2000, keepPreviousData: false })
}

export const STATE_LABEL: Record<string, string> = {
  idle: 'Nierozpoczęta',
  in_progress: 'W toku',
  ready: 'Gotowa do odbioru',
  claimed: 'Odebrana',
  needs_link: 'Wymaga połączonego konta',
  unavailable: 'Niedostępna (brak źródła danych)',
  inactive: 'Wyłączona przez administratora',
  locked: 'Zablokowana — ukończ poprzednią misję lub poczekaj na odblokowanie',
}

export const CLAIM_ERRORS: Record<string, string> = {
  already_claimed: 'Ta nagroda została już odebrana.',
  not_ready: 'Misja nie jest jeszcze ukończona według danych serwera.',
  mission_locked: 'Najpierw ukończ i odbierz poprzednią misję w tej kategorii.',
  cooldown: 'Kolejna misja będzie dostępna po zakończeniu odliczania.',
  daily_cap: 'Osiągnięto dzienny limit BC z misji. Spróbuj jutro.',
  rate_limited: 'Za dużo prób. Poczekaj chwilę.',
  not_found: 'Nie znaleziono misji.',
  server: 'Błąd serwera. Spróbuj ponownie.',
}
