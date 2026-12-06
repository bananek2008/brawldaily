'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Lock } from 'lucide-react'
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
  const [msg, setMsg] = useState('')
  const { data: me } = useMe()
  const { data, mutate } = useSWR<{ states?: Record<string, string> }>(me?.authenticated ? '/api/achievements' : null, fetcher)
  const states = data?.states
  const list = useMemo(() => ACHIEVEMENTS.filter((a) => family === 'all' || a.family === family), [family])
  const unlocked = states ? Object.values(states).filter((s) => s === 'unlocked' || s === 'claimed').length : 0

  async function claim(id: string) {
    const r = await send<any>(`/api/achievements/${id}/claim`, 'POST')
    setMsg(r.ok ? `Odebrano ${r.data.bc} BC.` : 'Nie można odebrać tej nagrody.')
    await mutate()
    refreshAll()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="flex flex-col gap-1 text-sm font-semibold sm:max-w-xs">
          Rodzina
          <select value={family} onChange={(e) => setFamily(e.target.value)} className="h-12 rounded-2xl border border-input bg-card px-3 text-base font-normal">
            <option value="all">Wszystkie ({ACHIEVEMENTS.length})</option>
            {ACHIEVEMENT_FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted-foreground" role="status">
          {me?.authenticated ? `Odblokowane: ${unlocked}/${ACHIEVEMENTS.length}. ${msg}` : 'Zaloguj się, aby śledzić odblokowane osiągnięcia.'}
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((a) => {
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
    </div>
  )
}
