'use client'

import Link from 'next/link'
import { useDeferredValue, useMemo, useState } from 'react'
import { MISSIONS } from '@/lib/missions'
import { ACHIEVEMENTS } from '@/lib/achievements'

export function SearchBrowser() {
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q).trim().toLowerCase()

  const results = useMemo(() => {
    if (dq.length < 2) return { missions: [], achievements: [] }
    return {
      missions: MISSIONS.filter((m) => `${m.title} ${m.description} ${m.titleEn} ${m.descriptionEn} ${m.code}`.toLowerCase().includes(dq)).slice(0, 20),
      achievements: ACHIEVEMENTS.filter((a) => !a.hidden && `${a.name} ${a.condition}`.toLowerCase().includes(dq)).slice(0, 20),
    }
  }, [dq])

  const total = results.missions.length + results.achievements.length

  return (
    <div className="flex flex-col gap-5">
      <label>
        <span className="sr-only">Szukaj</span>
        <input
          type="search"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Szukaj misji i osiągnięć…"
          className="h-14 w-full rounded-2xl border border-input bg-card px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <div aria-live="polite" className="text-sm text-muted-foreground">
        {dq.length < 2 ? 'Wpisz co najmniej 2 znaki.' : total === 0 ? 'Brak wyników.' : `Wyniki: ${total}`}
      </div>
      {results.missions.length > 0 && (
        <section>
          <h2 className="mb-2 font-heading text-lg font-semibold">Misje</h2>
          <ul className="flex flex-col gap-2">
            {results.missions.map((m) => (
              <li key={m.id}>
                <Link href={`/missions/${m.id}`} className="block rounded-2xl border border-border bg-card p-3 hover:bg-secondary">
                  <span className="font-semibold">{m.title}</span>
                  <span className="block text-sm text-muted-foreground">{m.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {results.achievements.length > 0 && (
        <section>
          <h2 className="mb-2 font-heading text-lg font-semibold">Osiągnięcia</h2>
          <ul className="flex flex-col gap-2">
            {results.achievements.map((a) => (
              <li key={a.id} className="rounded-2xl border border-border bg-card p-3">
                <span className="font-semibold">{a.name}</span>
                <span className="block text-sm text-muted-foreground">{a.condition}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
