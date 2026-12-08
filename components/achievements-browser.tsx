'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Check, ChevronDown, Lock, Search } from 'lucide-react'
import { ACHIEVEMENTS, ACHIEVEMENT_FAMILIES, RARITY_LABEL } from '@/lib/achievements'
import { BCAmount } from './ui-bits'
import { fetcher, refreshAll, send, useMe } from './use-api'

const STATE: Record<string, string> = {
  locked: 'Zablokowane',
  unlocked: 'Odblokowane – odbierz nagrodę',
  claimed: 'Nagroda odebrana',
  unavailable: 'Brak jeszcze źródła potwierdzenia',
}

export function AchievementsBrowser() {
  const [family, setFamily] = useState('all')
  const [query, setQuery] = useState('')
  const [familyOpen, setFamilyOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const { data: me } = useMe()
  const { data, mutate } = useSWR<{ states?: Record<string, string> }>(me?.authenticated ? '/api/achievements' : null, fetcher)
  const states = data?.states
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pl-PL')
    return ACHIEVEMENTS.filter((a) => {
      const inFamily = family === 'all' || a.family === family
      const searchable = a.hidden ? 'ukryte osiągnięcie' : `${a.name} ${a.condition} ${a.family}`
      return inFamily && (!q || searchable.toLocaleLowerCase('pl-PL').includes(q))
    })
  }, [family, query])
  const unlocked = states ? Object.values(states).filter((s) => s === 'unlocked' || s === 'claimed').length : 0
  const familyLabel = family === 'all' ? `Wszystkie (${ACHIEVEMENTS.length})` : family

  async function claim(id: string) {
    const r = await send<any>(`/api/achievements/${id}/claim`, 'POST')
    setMsg(r.ok ? `Odebrano ${r.data.bc} BC.` : 'Nie można odebrać tej nagrody.')
    await mutate()
    refreshAll()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <span className="mb-1 block text-sm font-bold">Rodzina osiągnięć</span>
          <button type="button" role="combobox" aria-expanded={familyOpen} aria-controls="achievement-family-options" onClick={() => setFamilyOpen((value) => !value)} onKeyDown={(e) => { if (e.key === 'Escape') setFamilyOpen(false) }} className="bd-filter-trigger flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 text-left text-sm font-bold">
            <span className="truncate">{familyLabel}</span>
            <ChevronDown className={`size-4 shrink-0 transition-transform duration-200 ${familyOpen ? 'rotate-180' : ''}`} />
          </button>
          {familyOpen && (
            <div id="achievement-family-options" role="listbox" aria-label="Wybierz rodzinę osiągnięć" className="bd-filter-menu absolute left-0 right-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border p-2 shadow-2xl">
              {['all', ...ACHIEVEMENT_FAMILIES].map((item) => {
                const selected = family === item
                const label = item === 'all' ? `Wszystkie (${ACHIEVEMENTS.length})` : item
                return <button key={item} type="button" role="option" aria-selected={selected} onClick={() => { setFamily(item); setFamilyOpen(false) }} className={`bd-filter-option flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-sm font-bold ${selected ? 'is-selected' : ''}`}><span>{label}</span>{selected && <Check className="size-4" />}</button>
              })}
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground" role="status">
          {me?.authenticated ? `Odblokowane: ${unlocked}/${ACHIEVEMENTS.length}. ${msg}` : 'Zaloguj się, aby śledzić odblokowane osiągnięcia.'}
        </p>
      </div>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <span className="sr-only">Szukaj osiągnięć</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Szukaj osiągnięć…" className="h-12 w-full rounded-2xl border border-input bg-card pl-11 pr-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </label>
      <p className="text-xs font-semibold text-muted-foreground" aria-live="polite">Znaleziono: {filtered.length}</p>
      {filtered.length === 0 ? <div className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nie znaleziono osiągnięć dla tych kryteriów.</div> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((a) => {
            const st = states?.[a.id]
            const hide = a.hidden && st !== 'unlocked' && st !== 'claimed'
            return (
              <li key={a.id} className={`flex flex-col gap-2 rounded-3xl border bg-card p-4 ${st === 'unlocked' ? 'border-accent' : 'border-border'}`}>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
                  <span>{a.family}</span>
                  <span className="rounded-full bg-secondary px-2.5 py-1">{RARITY_LABEL[a.rarity]}</span>
                </div>
                <h3 className="flex items-center gap-2 font-heading text-lg font-semibold">
                  {a.hidden && <Lock className="size-4 text-muted-foreground" aria-label="Ukryte" />}
                  {hide ? 'Ukryte osiągnięcie' : a.name}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{hide ? 'Warunek ujawni się po odblokowaniu.' : a.condition}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                  <BCAmount amount={a.bc} />
                  {st === 'unlocked' ? (
                    <button onClick={() => claim(a.id)} className="min-h-11 rounded-2xl bg-primary px-4 text-sm font-bold text-primary-foreground">Odbierz</button>
                  ) : (
                    <span className="text-xs text-muted-foreground">{st ? STATE[st] : a.needsApi ? 'Wymaga połączonego konta' : ''}</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
