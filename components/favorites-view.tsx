'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { AuthGate } from './auth-gate'
import { Card } from './ui-bits'
import { fetcher, send } from './use-api'

const LABEL: Record<string, string> = { brawler: 'Zadymiarze', mission: 'Misje', achievement: 'Osiągnięcia', mode: 'Tryby', map: 'Mapy', club: 'Kluby' }
const HREF = (k: string, id: string) => (k === 'brawler' ? `/brawlers/${id}` : k === 'mission' ? `/missions/${id}` : k === 'club' ? `/clubs?tag=${id}` : k === 'achievement' ? '/achievements' : '#')

function Inner() {
  const { data, mutate } = useSWR<{ items: { kind: string; item_id: string; label: string }[] }>('/api/favorites', fetcher)
  if (!data) return <p role="status" className="text-sm text-muted-foreground">Ładowanie…</p>
  if (!data.items.length) return <Card className="text-center"><p className="font-heading text-lg font-semibold">Nic tu jeszcze nie ma</p><p className="mt-1 text-sm text-muted-foreground">Dodaj zadymiarza, klub lub misję do ulubionych przyciskiem serca.</p></Card>
  const groups = Object.entries(Object.groupBy(data.items, (i) => i.kind))
  return (
    <div className="flex flex-col gap-4">
      {groups.map(([kind, items]) => (
        <Card key={kind}>
          <h2 className="mb-2 font-heading text-lg font-semibold">{LABEL[kind] ?? kind}</h2>
          <ul className="flex flex-col gap-2">
            {items!.map((i) => (
              <li key={i.item_id} className="flex items-center justify-between gap-2 rounded-2xl bg-secondary px-4 py-3">
                <Link href={HREF(kind, i.item_id)} className="font-semibold underline-offset-4 hover:underline">{i.label}</Link>
                <button onClick={async () => { await send('/api/favorites', 'DELETE', { kind, itemId: i.item_id }); void mutate() }} className="min-h-11 rounded-2xl border border-border bg-card px-4 text-sm font-semibold">Usuń</button>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}

export function FavoritesView() {
  return <AuthGate reason="Ulubione są zapisywane na koncie.">{() => <Inner />}</AuthGate>
}
