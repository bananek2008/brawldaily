'use client'

import Link from 'next/link'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { CATEGORY_LABEL, DIFFICULTY, MISSIONS, type Category, type Difficulty } from '@/lib/missions'
import { BCAmount, CapabilityBadge, DifficultyBadge, ProgressBar } from './ui-bits'
import { STATE_LABEL, useProgress } from './use-api'
import { MissionCycleCountdown } from './mission-cycle-countdown'

const PAGE = 12

function MissionUnlockTimer({ unlockAt }: { unlockAt: string }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const ms = Math.max(0, new Date(unlockAt).getTime() - now)
  const days = Math.floor(ms / 86400000)
  const hours = String(Math.floor(ms / 3600000) % 24).padStart(2, '0')
  const minutes = String(Math.floor(ms / 60000) % 60).padStart(2, '0')
  const seconds = String(Math.floor(ms / 1000) % 60).padStart(2, '0')
  return <span className="bd-season-countdown inline-flex min-h-8 items-center rounded-lg px-3 font-black tabular-nums">{days ? `${days} d ${hours}:${minutes}:${seconds}` : `${hours}:${minutes}:${seconds}`}</span>
}

export function MissionsBrowser({ initialCategory = 'daily' as Category | 'all' }) {
  const [cat, setCat] = useState<Category | 'all'>(initialCategory)
  const [diff, setDiff] = useState<Difficulty | 'all'>('all')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const dq = useDeferredValue(q)
  const { data: progress } = useProgress()

  const list = useMemo(
    () => MISSIONS.filter((m) =>
      (cat === 'all' || m.category === cat) &&
      (diff === 'all' || m.difficulty === diff) &&
      (!dq || `${m.title} ${m.description} ${m.titleEn} ${m.descriptionEn}`.toLowerCase().includes(dq.toLowerCase())),
    ),
    [cat, diff, dq],
  )
  const pages = Math.max(1, Math.ceil(list.length / PAGE))
  const current = Math.min(page, pages)
  const shown = list.slice((current - 1) * PAGE, current * PAGE)
  const filtered = cat !== 'all' || diff !== 'all' || q !== ''
  const chip = (active: boolean) =>
    `min-h-11 rounded-2xl border-2 px-4 text-sm font-extrabold shadow-sm transition-all duration-200 ${active ? 'border-primary/80 bg-primary text-primary-foreground shadow-md shadow-primary/20' : 'border-primary/25 bg-card hover:border-primary/55 hover:bg-secondary'}`

  return (
    <div className="flex flex-col gap-5">
      <MissionCycleCountdown category={cat}/>
      <div role="tablist" aria-label="Kategoria misji" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(['all', 'daily', 'weekly', 'monthly', 'seasonal', 'unlimited'] as const).map((c) => (
          <button key={c} role="tab" aria-selected={cat === c} className={`${chip(cat === c)} shrink-0`} onClick={() => { setCat(c); setPage(1) }}>
            {c === 'all' ? 'Wszystkie' : CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex-1"><span className="sr-only">Szukaj misji</span><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Szukaj misji…" className="h-12 w-full rounded-2xl border border-input bg-card px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"/></label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Trudność">
          {(['all', 'easy', 'normal', 'hard', 'expert', 'legendary'] as const).map((d) => <button key={d} aria-pressed={diff === d} className={chip(diff === d)} onClick={() => { setDiff(d); setPage(1) }}>{d === 'all' ? 'Każda' : DIFFICULTY[d].label}</button>)}
        </div>
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground" aria-live="polite">
        <span>Znaleziono: {list.length}</span>
        {filtered && <button className="bd-clear-filters inline-flex min-h-10 items-center justify-center rounded-xl border border-primary/35 bg-primary/10 px-3 font-extrabold text-primary shadow-sm transition-all hover:border-primary/60 hover:bg-primary/15" onClick={() => { setCat('all'); setDiff('all'); setQ(''); setPage(1) }}>Wyczyść filtry</button>}
      </div>
      {shown.length === 0 ? <div className="rounded-3xl border border-dashed border-border p-10 text-center"><p className="font-heading text-lg font-semibold">Brak misji dla tych filtrów</p><p className="mt-1 text-sm text-muted-foreground">Zmień kryteria lub wyczyść filtry.</p></div> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map((m) => {
            const item = progress?.items?.[m.id]
            const locked = item?.state === 'locked'
            return <li key={m.id} className="rise">
              <Link href={`/missions/${m.id}`} aria-disabled={locked} className={`flex h-full flex-col gap-3 rounded-3xl border border-border bg-card p-4 transition-colors hover:bg-secondary ${locked ? 'border-amber-400/35 bg-amber-400/5' : ''}`}>
                <div className="flex flex-wrap items-center gap-2"><DifficultyBadge difficulty={m.difficulty}/><span className="text-xs font-semibold text-muted-foreground">{CATEGORY_LABEL[m.category]}</span>{locked&&<span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-2 py-1 text-[10px] font-black uppercase text-amber-200">Zablokowana</span>}</div>
                <h3 className="font-heading text-lg leading-snug font-semibold">{m.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{m.description}</p>
                {locked ? <div className="rounded-xl border border-dashed border-amber-400/30 bg-amber-400/5 p-3 text-xs"><p className="font-bold text-amber-100">Postęp jest wstrzymany do odblokowania.</p>{item?.unlockAt?<p className="mt-1">Odblokowanie za: <MissionUnlockTimer unlockAt={item.unlockAt}/></p>:<p className="mt-1 text-muted-foreground">Najpierw ukończ i odbierz poprzedni etap.</p>}</div> : <ProgressBar value={item?.value??0} max={m.target} label={`Postęp misji ${m.title}`}/>}
                {item&&!locked&&<p className={`text-xs font-semibold ${item.state==='ready'?'text-accent':'text-muted-foreground'}`}>{STATE_LABEL[item.state]}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2"><BCAmount amount={m.bc}/><CapabilityBadge capability={m.capability}/></div>
              </Link>
            </li>
          })}
        </ul>
      )}
      {pages>1&&<nav aria-label="Paginacja" className="flex items-center justify-center gap-3"><button disabled={current===1} onClick={()=>setPage(current-1)} className="min-h-11 rounded-2xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40">Poprzednia</button><span className="text-sm">{current} / {pages}</span><button disabled={current===pages} onClick={()=>setPage(current+1)} className="min-h-11 rounded-2xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40">Następna</button></nav>}
    </div>
  )
}
