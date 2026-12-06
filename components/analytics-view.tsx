'use client'

import useSWR from 'swr'
import { AuthGate } from './auth-gate'
import { Card } from './ui-bits'
import { fetcher } from './use-api'

function TrophyChart({ points }: { points: { trophies: number; created_at: string }[] }) {
  if (points.length < 2) return <p className="text-sm text-muted-foreground">Potrzeba co najmniej dwóch snapshotów, aby narysować wykres. Odśwież dane konta w różnych momentach.</p>
  const w = 600, h = 200, pad = 28
  const ys = points.map((p) => p.trophies)
  const min = Math.min(...ys), max = Math.max(...ys), span = Math.max(1, max - min)
  const t0 = new Date(points[0].created_at).getTime(), t1 = new Date(points.at(-1)!.created_at).getTime(), ts = Math.max(1, t1 - t0)
  const xy = points.map((p) => [pad + ((new Date(p.created_at).getTime() - t0) / ts) * (w - pad * 2), h - pad - ((p.trophies - min) / span) * (h - pad * 2)])
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const desc = `Wykres trofeów: od ${ys[0]} do ${ys.at(-1)}, minimum ${min}, maksimum ${max}, ${points.length} pomiarów.`
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={desc} className="w-full">
        <path d={d} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" />
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="var(--primary)" />)}
        <text x={pad} y={14} fontSize="11" fill="var(--muted-foreground)">{max}</text>
        <text x={pad} y={h - 8} fontSize="11" fill="var(--muted-foreground)">{min}</text>
      </svg>
      <figcaption className="text-xs text-muted-foreground">Linia łączy rzeczywiste pomiary (bez interpolacji między snapshotami). {desc}</figcaption>
    </figure>
  )
}

function Bars({ title, rows }: { title: string; rows: { k: string; c: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.c))
  return (
    <Card>
      <h2 className="mb-3 font-heading text-lg font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">Brak danych w tym zakresie.</p> : (
        <ul className="flex flex-col gap-2">{rows.map((r) => (
          <li key={r.k} className="text-sm"><div className="flex justify-between"><span>{r.k}</span><span className="tabular-nums font-semibold">{r.c}</span></div><div className="h-2 rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${(r.c / max) * 100}%` }} /></div></li>
        ))}</ul>
      )}
    </Card>
  )
}

function Inner({ days, wrapped }: { days: number; wrapped: boolean }) {
  const { data, isLoading } = useSWR<any>(`/api/analytics?days=${days}`, fetcher)
  if (isLoading || !data) return <p role="status" className="text-sm text-muted-foreground">Ładowanie…</p>
  const s = data.snapshots as { trophies: number; created_at: string }[]
  const delta = s.length >= 2 ? s.at(-1)!.trophies - s[0].trophies : null
  const best = s.length ? Math.max(...s.map((x) => x.trophies)) : null
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ['Zmiana trofeów', delta === null ? 'brak danych' : `${delta > 0 ? '+' : ''}${delta}`],
          ['Rekord w okresie', best ?? 'brak danych'],
          ['Bitwy w logu', data.battles.battles],
          ['Aktywne dni', data.activeDays],
        ].map(([l, v]) => <Card key={String(l)}><p className="text-sm text-muted-foreground">{l}</p><p className="font-heading text-2xl font-semibold tabular-nums">{v}</p></Card>)}
      </div>
      {wrapped && <Card><p className="text-sm">W tym okresie ukończyłeś <strong>{data.claims.c}</strong> misji i zdobyłeś <strong>{data.claims.bc} BC</strong> z misji. Najczęściej grany tryb: <strong>{data.modes[0]?.k ?? 'brak danych'}</strong>, zadymiarz: <strong>{data.brawlers[0]?.k ?? 'brak danych'}</strong>.</p></Card>}
      <Card><h2 className="mb-3 font-heading text-lg font-semibold">Historia trofeów ({s.length} pomiarów)</h2><TrophyChart points={s} /></Card>
      <div className="grid gap-4 sm:grid-cols-2"><Bars title="Tryby (z logu bitew)" rows={data.modes} /><Bars title="Zadymiarze (z logu bitew)" rows={data.brawlers} /></div>
      <p className="text-xs text-muted-foreground">Historia bitew obejmuje tylko ostatnie ~25 meczów, więc liczby są pewne tylko dla odnotowanych bitew. Nie szacujemy zwycięstw ani czasu gry.</p>
    </div>
  )
}

export function AnalyticsView({ days = 30, wrapped = false }: { days?: number; wrapped?: boolean }) {
  return <AuthGate reason="Statystyki powstają z Twoich snapshotów po połączeniu konta.">{() => <Inner days={days} wrapped={wrapped} />}</AuthGate>
}
