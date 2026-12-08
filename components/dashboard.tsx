'use client'

import Link from 'next/link'
import { useState } from 'react'
import { BCAmount, Card, DifficultyBadge, ProgressBar } from './ui-bits'
import { STATE_LABEL, refreshAll, send, useMe, useProgress } from './use-api'
import { missionsByCategory } from '@/lib/missions'

export function Dashboard() {
  const { data: me } = useMe()
  const authed = !!me?.authenticated
  const { data: progress, mutate } = useProgress(authed)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const daily = missionsByCategory('daily')

  if (!me) return <p role="status" className="py-6 text-center text-sm text-muted-foreground">Ładowanie…</p>
  if (!authed) {
    return (
      <Card className="rise text-center">
        <h2 className="font-heading text-xl font-semibold">Zacznij zdobywać BrawlCoins</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Załóż konto, aby odbierać dzienny bonus, ukończyć misje i pojawić się w rankingach.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link href="/sign-up" className="inline-flex min-h-12 items-center rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Załóż konto</Link>
          <Link href="/sign-in" className="inline-flex min-h-12 items-center rounded-2xl bg-secondary px-5 font-bold">Zaloguj się</Link>
        </div>
      </Card>
    )
  }

  const g = progress?.globals
  const ready = progress ? Object.values(progress.items).filter((i) => i.state === 'ready').length : 0
  const bonus = progress?.items?.['d-07']

  async function dailyBonus() {
    setBusy(true)
    await send('/api/activity', 'POST', { kind: 'daily_bonus' })
    setNote('Dzienny bonus zarejestrowany. Odbierz nagrodę w misji „Dzienny bonus”.')
    await mutate()
    setBusy(false)
  }
  async function sync() {
    setBusy(true)
    const r = await send<any>('/api/sync', 'POST')
    setNote(r.ok ? `Zsynchronizowano konto. Nowych bitew w logu: ${r.data.battles}.` : r.status === 404 ? 'Najpierw połącz konto Brawl Stars.' : r.status === 429 ? 'Odczekaj chwilę przed kolejną synchronizacją.' : 'Dane Brawl Stars są chwilowo niedostępne.')
    await mutate()
    refreshAll()
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rise grid gap-3 sm:grid-cols-4">
        <Card><p className="text-sm text-muted-foreground">Saldo</p><p className="font-heading text-3xl font-semibold tabular-nums">{me.balance} BC</p></Card>
        <Card><p className="text-sm text-muted-foreground">Seria dni</p><p className="font-heading text-3xl font-semibold tabular-nums">{g?.streak ?? '…'}</p></Card>
        <Card><p className="text-sm text-muted-foreground">Trofea (ostatni snapshot)</p><p className="font-heading text-3xl font-semibold tabular-nums">{g ? (g.linked ? g.trophiesNow : '—') : '…'}</p></Card>
        <Card><p className="text-sm text-muted-foreground">Do odebrania</p><p className="font-heading text-3xl font-semibold tabular-nums">{ready}</p></Card>
      </div>
      <Card className="rise flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-heading text-lg font-semibold">Cześć, {me.profile?.display_name}</p>
          <p className="text-sm text-muted-foreground" role="status">{note || (g?.linked ? `Ostatnia synchronizacja: ${g.lastSyncAt ? new Date(g.lastSyncAt).toLocaleString('pl-PL') : 'brak'}` : 'Połącz konto Brawl Stars, aby odblokować misje wymagające danych z gry.')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {bonus && bonus.state !== 'claimed' && bonus.state !== 'ready' && <button onClick={dailyBonus} disabled={busy} className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-white bd-white-stroke disabled:opacity-60">Wejdź po dzienny bonus</button>}
          {g?.linked ? <button onClick={sync} disabled={busy} className="min-h-12 rounded-2xl bg-secondary px-5 font-bold disabled:opacity-60">Synchronizuj konto</button> : <Link href="/connect" className="inline-flex min-h-12 items-center rounded-2xl bg-secondary px-5 font-bold">Połącz konto</Link>}
        </div>
      </Card>
      <section className="rise">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-heading text-2xl font-semibold">Dzisiejsze misje</h2>
          <Link href="/missions" className="bd-all-missions inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border-2 border-primary/40 bg-primary/10 px-3 text-sm font-extrabold text-primary shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/70 hover:bg-primary/15">Wszystkie misje</Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {daily.map((m) => {
            const p = progress?.items?.[m.id]
            return (
              <li key={m.id}>
                <Link href={`/missions/${m.id}`} className="flex h-full flex-col gap-3 rounded-3xl border border-border bg-card p-4 hover:bg-secondary">
                  <DifficultyBadge difficulty={m.difficulty} />
                  <h3 className="font-heading text-lg font-semibold">{m.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{m.description}</p>
                  <ProgressBar value={p?.value ?? 0} max={m.target} label={m.title} />
                  <div className="flex items-center justify-between gap-2"><BCAmount amount={p?.bc ?? m.bc} /><span className={`text-xs font-semibold ${p?.state === 'ready' ? 'text-accent' : 'text-muted-foreground'}`}>{p ? STATE_LABEL[p.state] : '…'}</span></div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
