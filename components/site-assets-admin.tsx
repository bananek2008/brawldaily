'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Card } from './ui-bits'
import { fetcher, send } from './use-api'
import { CurrencyMark } from './currency-mark'

const items = [
  { key: 'brawlcoins', title: 'BrawlCoins', description: 'Główna grafika waluty BrawlCoins używana w całej aplikacji.' },
  { key: 'xp', title: 'XP', description: 'Główna grafika punktów doświadczenia używana w całej aplikacji.' },
  { key: 'logo', title: 'Logo BrawlDaily', description: 'Logo w nagłówku, na stronie głównej i w pozostałych miejscach identyfikacji aplikacji.' },
] as const

export function SiteAssetsAdmin({ mode }: { mode: 'currencies' | 'branding' }) {
  const { data, mutate } = useSWR<any>('/api/site-assets', fetcher)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')

  async function upload(key: string, file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 950 * 1024) {
      setNote('Wybierz PNG, JPG lub WebP o rozmiarze do 950 KB.')
      return
    }
    setBusy(key)
    const reader = new FileReader()
    reader.onload = async () => {
      const result = await send('/api/admin/site-assets', 'POST', { key, dataUrl: typeof reader.result === 'string' ? reader.result : '' })
      setNote(result.ok ? 'Grafika została zapisana i będzie używana globalnie.' : `Nie udało się zapisać grafiki: ${result.data?.error ?? result.status}`)
      await mutate()
      setBusy('')
    }
    reader.onerror = () => { setNote('Nie udało się odczytać pliku.'); setBusy('') }
    reader.readAsDataURL(file)
  }

  async function reset(key: string) {
    setBusy(key)
    const result = await send('/api/admin/site-assets', 'POST', { key, dataUrl: null })
    setNote(result.ok ? 'Przywrócono domyślną grafikę.' : 'Nie udało się przywrócić grafiki.')
    await mutate()
    setBusy('')
  }

  const shown = items.filter((item) => mode === 'currencies' ? item.key !== 'logo' : item.key === 'logo')
  return (
    <div className="flex flex-col gap-3">
      {shown.map((item) => {
        const src = data?.assets?.[item.key] as string | null | undefined
        return (
          <Card key={item.key}>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex size-16 items-center justify-center rounded-2xl border border-border bg-secondary p-2">
                {item.key === 'logo'
                  ? src ? <img src={src} alt="Podgląd logo" className="size-full rounded-2xl border-[3px] border-black object-cover" /> : <span className="font-black">BD</span>
                  : <CurrencyMark type={item.key} className="size-12" />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-heading text-lg font-semibold">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
                <p className="mt-1 text-xs text-muted-foreground">{src ? 'Ustawiona własna grafika' : 'Używana grafika domyślna'}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground">
                {busy === item.key ? 'Zapisywanie…' : 'Wybierz grafikę'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={!!busy} onChange={(e) => { void upload(item.key, e.target.files?.[0]); e.currentTarget.value = '' }} />
              </label>
              <button type="button" disabled={!src || !!busy} onClick={() => void reset(item.key)} className="min-h-11 rounded-xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40">Przywróć domyślną</button>
            </div>
          </Card>
        )
      })}
      <p role="status" className="text-sm text-accent">{note}</p>
      <p className="text-xs text-muted-foreground">Obsługiwane formaty: PNG, JPG i WebP do 950 KB. Zmiany są zapisywane centralnie i widoczne dla wszystkich użytkowników.</p>
    </div>
  )
}
