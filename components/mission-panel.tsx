'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { BCAmount, CapabilityBadge, Card, ProgressBar } from './ui-bits'
import { CLAIM_ERRORS, STATE_LABEL, refreshAll, send, useMe, useProgress } from './use-api'
import { CAPABILITY_LABEL, type Mission } from '@/lib/missions'

export function MissionPanel({ mission: m }: { mission: Mission }) {
  const { data: me } = useMe()
  const authed = !!me?.authenticated
  const { data: progress, isLoading, mutate } = useProgress(authed)
  const p = progress?.items?.[m.id]
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  const unlockLeft = p?.unlockAt ? Math.max(0, new Date(p.unlockAt).getTime() - now) : 0
  const unlockLabel = unlockLeft >= 86400000 ? `${Math.floor(unlockLeft / 86400000)} d ${String(Math.floor(unlockLeft / 3600000) % 24).padStart(2,'0')} godz. ${String(Math.floor(unlockLeft / 60000) % 60).padStart(2,'0')} min` : `${String(Math.floor(unlockLeft / 3600000)).padStart(2,'0')}:${String(Math.floor(unlockLeft / 60000) % 60).padStart(2,'0')}:${String(Math.floor(unlockLeft / 1000) % 60).padStart(2,'0')}`

  async function claim() {
    setBusy(true)
    setMsg(null)
    const r = await send<any>(`/api/missions/${m.id}/claim`, 'POST')
    setBusy(false)
    if (r.ok) setMsg({ ok: true, text: `Odebrano ${r.data.bc} BC. Nowe saldo: ${r.data.balance} BC.` })
    else setMsg({ ok: false, text: CLAIM_ERRORS[r.data.error] ?? 'Nie udało się odebrać nagrody.' })
    await mutate()
    refreshAll()
  }

  const state = p?.state
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card className="sm:col-span-2">
        <h2 className="mb-2 font-heading text-lg font-semibold">Jak to zrobić</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{m.instruction}</p>
      </Card>
      <Card>
        <h2 className="mb-3 font-heading text-lg font-semibold">Postęp</h2>
        {state === 'locked' ? <div className="rounded-2xl border border-dashed border-amber-400/40 bg-amber-400/5 p-4"><p className="font-bold text-amber-200">Postęp wstrzymany do odblokowania</p>{p?.unlockAt ? <p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-black">Następny etap za: <span className="bd-season-countdown inline-flex min-h-9 items-center rounded-lg px-3 tabular-nums">{unlockLabel}</span></p> : <p className="mt-1 text-sm text-muted-foreground">Najpierw ukończ i odbierz poprzedni etap.</p>}</div> : <ProgressBar value={p?.value ?? 0} max={m.target} label={`Postęp misji ${m.title}`} />}
        <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
          {!authed && 'Zaloguj się, aby śledzić postęp. Postęp jest liczony wyłącznie po stronie serwera.'}
          {authed && isLoading && 'Wczytywanie postępu z serwera…'}
          {authed && state && `Stan: ${STATE_LABEL[state]}.`}
          {authed && state && p && ` Okres: ${p.periodKey}.`}
        </p>
        {state === 'needs_link' && (
          <Link href="/connect" className="mt-3 inline-flex min-h-11 items-center rounded-2xl bg-secondary px-4 text-sm font-bold">Połącz konto</Link>
        )}
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">Nagroda i weryfikacja</h2>
        <BCAmount amount={p?.bc ?? m.bc} />
        <CapabilityBadge capability={m.capability} />
        <p className="text-sm leading-relaxed text-muted-foreground">{CAPABILITY_LABEL[m.capability].hint}</p>
        {authed ? (
          <button
            onClick={claim}
            disabled={busy || state !== 'ready'}
            aria-describedby="claim-note"
            className="min-h-12 rounded-2xl bg-primary px-4 font-bold text-primary-foreground disabled:bg-secondary disabled:text-foreground disabled:opacity-60"
          >
            {state === 'claimed' ? 'Nagroda odebrana' : busy ? 'Odbieranie…' : 'Odbierz nagrodę'}
          </button>
        ) : (
          <Link href="/sign-in" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-primary px-4 font-bold text-primary-foreground">Zaloguj się, aby odebrać</Link>
        )}
        <p id="claim-note" role="status" className={`text-xs ${msg ? (msg.ok ? 'text-accent' : 'text-destructive') : 'text-muted-foreground'}`}>
          {msg?.text ?? 'Odbiór jest weryfikowany ponownie na serwerze i zapisywany w księdze transakcji.'}
        </p>
      </Card>
    </div>
  )
}
