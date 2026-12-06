'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Card } from './ui-bits'
import { fetcher, useMe } from './use-api'

const TABS = [
  ['global', 'Globalny (dożywotni)'],
  ['weekly', 'Tygodniowy'],
  ['monthly', 'Miesięczny'],
  ['seasonal', 'Sezonowy'],
  ['friends', 'Znajomi'],
] as const

export function RankingsView() {
  const [scope, setScope] = useState<(typeof TABS)[number][0]>('global')
  const { data: me } = useMe()
  const { data, isLoading } = useSWR<any>(`/api/rankings?scope=${scope}`, fetcher)
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Zakres rankingu" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={scope === k} onClick={() => setScope(k)} className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold ${scope === k ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'}`}>{l}</button>
        ))}
      </div>
      <Card>
        <p className="mb-3 text-sm text-muted-foreground">
          Punkty = BC zdobyte z misji i osiągnięć w danym okresie. Korekty administratora i konta z ukrytym profilem nie są liczone. Remis rozstrzyga czas osiągnięcia wyniku.
        </p>
        {scope === 'friends' && !me?.authenticated ? (
          <p className="text-sm">Zaloguj się, aby zobaczyć ranking znajomych.</p>
        ) : isLoading || !data ? (
          <p role="status" className="text-sm text-muted-foreground">Ładowanie…</p>
        ) : !data.items?.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Brak wyników w tym okresie. Ukończ misję, aby pojawić się w rankingu.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {data.items.map((r: any) => (
              <li key={r.username} className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${r.me ? 'bg-primary/15 ring-1 ring-primary' : 'bg-secondary'}`}>
                <span className="w-8 text-center font-heading text-lg font-semibold tabular-nums">{r.rank}</span>
                <a href={`/profile/${r.username}`} className="min-w-0 flex-1 truncate font-semibold underline-offset-4 hover:underline">{r.displayName} <span className="text-sm font-normal text-muted-foreground">@{r.username}</span></a>
                <span className="font-bold text-accent tabular-nums">{r.score} pkt</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  )
}
