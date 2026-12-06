'use client'

import { Heart } from 'lucide-react'
import useSWR from 'swr'
import { fetcher, send } from './use-api'

export function FavoriteButton({ kind, itemId, label }: { kind: string; itemId: string; label: string }) {
  const { data, mutate } = useSWR<{ items?: { kind: string; item_id: string }[]; error?: string }>('/api/favorites', fetcher)
  if (data?.error === 'auth') return null
  const on = !!data?.items?.some((f) => f.kind === kind && f.item_id === itemId)
  return (
    <button
      aria-pressed={on}
      onClick={async () => {
        if (on) await send('/api/favorites', 'DELETE', { kind, itemId })
        else await send('/api/favorites', 'POST', { kind, itemId, label })
        void mutate()
      }}
      className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-secondary px-4 text-sm font-semibold"
    >
      <Heart className={`size-4 ${on ? 'fill-primary text-primary' : ''}`} aria-hidden />
      {on ? 'W ulubionych' : 'Dodaj do ulubionych'}
    </button>
  )
}
