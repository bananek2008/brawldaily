'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Card } from './ui-bits'
import { fetcher, send } from './use-api'
import { CurrencyMark } from './currency-mark'

const items = [
  { key: 'brawlcoins', title: 'BrawlCoins', description: 'Grafika waluty wykorzystywana przy saldzie i nagrodach.' },
  { key: 'xp', title: 'XP', description: 'Grafika punktów doświadczenia wykorzystywana w interfejsie.' },
  { key: 'logo', title: 'Logo BrawlDaily', description: 'Główna identyfikacja marki w nagłówku i na stronie startowej.' },
  { key: 'hero_stars', title: 'Gwiazdki w tle strony głównej', description: 'Wgraj własną grafikę PNG, JPG lub WebP. Zostanie użyta zamiast domyślnej emoji ✦ w animowanym tle górnej ramki.' },
] as const

export function SiteAssetsAdmin({ mode }: { mode: 'currencies' | 'branding' | 'effects' }) {
  const { data, mutate } = useSWR<any>('/api/site-assets', fetcher)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState<Record<string, string>>({})

  function stage(key: string, file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 950 * 1024) {
      setNote('Wybierz PNG, JPG lub WebP o rozmiarze do 950 KB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPending((prev) => ({ ...prev, [key]: reader.result as string }))
        setNote('Podgląd gotowy. Zapisz grafikę, aby opublikować ją w całej aplikacji.')
      }
    }
    reader.onerror = () => setNote('Nie udało się odczytać pliku.')
    reader.readAsDataURL(file)
  }

  async function save(key: string) {
    const dataUrl = pending[key]
    if (!dataUrl || busy) return
    setBusy(key)
    const result = await send('/api/admin/site-assets', 'POST', { key, dataUrl })
    setNote(result.ok ? 'Grafika została zapisana i będzie używana globalnie.' : `Nie udało się zapisać grafiki: ${result.data?.error ?? result.status}`)
    if (result.ok) {
      setPending((prev) => { const next = { ...prev }; delete next[key]; return next })
      await mutate()
    }
    setBusy('')
  }

  async function reset(key: string) {
    if (busy) return
    setBusy(key)
    const result = await send('/api/admin/site-assets', 'POST', { key, dataUrl: null })
    setNote(result.ok ? 'Przywrócono domyślną grafikę.' : 'Nie udało się przywrócić grafiki.')
    if (result.ok) {
      setPending((prev) => { const next = { ...prev }; delete next[key]; return next })
      await mutate()
    }
    setBusy('')
  }

  const shown = items.filter((item) => mode === 'currencies' ? item.key === 'brawlcoins' || item.key === 'xp' : mode === 'branding' ? item.key === 'logo' : item.key === 'hero_stars')
  return (
    <div className="flex flex-col gap-3">
      <Card>
        <h2 className="font-heading text-lg font-bold">Biblioteka grafik BrawlDaily</h2>
        <p className="mt-1 text-sm text-muted-foreground">Wybierz grafikę marki, walut lub efektów wizualnych strony głównej. Własny obraz gwiazd zastąpi domyślną emoji w subtelnej animacji ograniczonej do górnej ramki.</p>
      </Card>
      {shown.map((item) => {
        const src = data?.assets?.[item.key] as string | null | undefined
        const preview = pending[item.key] ?? src
        return (
          <Card key={item.key}>
            <div className="flex items-start gap-4">
              <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary p-2">
                {preview
                  ? <img src={preview} alt={`Podgląd: ${item.title}`} className="size-full rounded-xl object-contain" />
                  : item.key === 'logo' ? <span className="font-heading text-xl font-black text-primary">BD ★</span> : item.key === 'hero_stars' ? <span className="text-4xl text-primary">✦</span> : <CurrencyMark type={item.key} className="size-12" />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-heading text-lg font-semibold">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
                <p className="mt-1 text-xs font-semibold text-muted-foreground">{pending[item.key] ? 'Podgląd niezapisanych zmian' : src ? 'Ustawiona własna grafika' : 'Używana grafika domyślna'}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-secondary px-4 text-sm font-bold">
                Wybierz plik
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={!!busy} onChange={(e) => { stage(item.key, e.target.files?.[0]); e.currentTarget.value = '' }} />
              </label>
              {pending[item.key] && <>
                <button type="button" disabled={!!busy} onClick={() => void save(item.key)} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy === item.key ? 'Zapisywanie…' : 'Zapisz grafikę'}</button>
                <button type="button" disabled={!!busy} onClick={() => setPending((prev) => { const next = { ...prev }; delete next[item.key]; return next })} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold">Anuluj</button>
              </>}
              <button type="button" disabled={!src || !!busy} onClick={() => void reset(item.key)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-40">Przywróć domyślną</button>
            </div>
          </Card>
        )
      })}
      <p role="status" className="text-sm text-accent">{note}</p>
      <p className="text-xs text-muted-foreground">PNG, JPG lub WebP do 950 KB. Podgląd jest lokalny do czasu zapisania; po zapisie zasób jest udostępniany wszystkim użytkownikom.</p>
    </div>
  )
}
