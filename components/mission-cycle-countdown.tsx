'use client'

import { useEffect, useRef, useState } from 'react'
import { CATEGORY_LABEL, type Category } from '@/lib/missions'

function warsawParts(timestamp: number) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(timestamp))
  return Object.fromEntries(parts.map((part) => [part.type, Number(part.value)])) as Record<string, number>
}

function warsawOffset(timestamp: number) {
  const p = warsawParts(timestamp)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - timestamp
}

function nextBoundary(category: Category, now: number): number | null {
  if (category === 'unlimited') return null
  const p = warsawParts(now)
  let year = p.year
  let month = p.month
  let day = p.day
  if (category === 'daily') {
    const next = new Date(Date.UTC(year, month - 1, day + 1))
    year = next.getUTCFullYear(); month = next.getUTCMonth() + 1; day = next.getUTCDate()
  } else if (category === 'weekly') {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
    const untilMonday = (8 - weekday) % 7 || 7
    const next = new Date(Date.UTC(year, month - 1, day + untilMonday))
    year = next.getUTCFullYear(); month = next.getUTCMonth() + 1; day = next.getUTCDate()
  } else if (category === 'monthly') {
    const next = new Date(Date.UTC(year, month, 1))
    year = next.getUTCFullYear(); month = next.getUTCMonth() + 1; day = 1
  } else {
    const nextMonth = Math.floor((month - 1) / 3) * 3 + 4
    const next = new Date(Date.UTC(year, nextMonth - 1, 1))
    year = next.getUTCFullYear(); month = next.getUTCMonth() + 1; day = 1
  }
  const localTarget = Date.UTC(year, month - 1, day)
  const estimate = localTarget - warsawOffset(now)
  return localTarget - warsawOffset(estimate)
}

export function MissionCycleCountdown({ category }: { category: Category | 'all' }) {
  const rootRef = useRef<HTMLElement>(null)
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    const update = () => {
      const customEnd = rootRef.current?.dataset.editorCountdownEnd
      const next = customEnd ? new Date(customEnd).getTime() : category === 'all' ? null : nextBoundary(category, Date.now())
      setLeft(next === null ? null : Math.max(0, next - Date.now()))
    }
    update()
    const id = window.setInterval(update, 1000)
    return () => window.clearInterval(id)
  }, [category])

  const label = category === 'all' ? 'Wybierz kategorię misji' : CATEGORY_LABEL[category]
  if (category === 'seasonal') return null
  if (category === 'all') {
    return <section className="bd-tester-banner rounded-2xl border p-4"><p className="font-heading text-lg font-black">Cykle misji</p><p className="mt-1 text-sm text-muted-foreground">Każda kategoria ma własny termin odnowienia. Wybierz zakładkę, aby zobaczyć dokładne odliczanie.</p></section>
  }
  if (category === 'unlimited') {
    return <section className="bd-tester-banner rounded-2xl border p-4"><p className="font-heading text-lg font-black">Misje bezterminowe</p><p className="mt-1 text-sm text-muted-foreground">Te misje nie wygasają i nie mają cyklicznego resetu.</p></section>
  }
  const days = left === null ? '--' : String(Math.floor(left / 86400000))
  const hours = left === null ? '--' : String(Math.floor(left / 3600000) % 24).padStart(2, '0')
  const minutes = left === null ? '--' : String(Math.floor(left / 60000) % 60).padStart(2, '0')
  const seconds = left === null ? '--' : String(Math.floor(left / 1000) % 60).padStart(2, '0')
  return (
    <section ref={rootRef} data-editor-countdown="true" className="bd-tester-banner rounded-2xl border p-4 sm:p-5" aria-live="off">
      <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">Koniec aktualnego cyklu · {label}</p>
      <p className="mt-2 font-heading text-2xl font-black tabular-nums sm:text-3xl">{days} dni · {hours} godz · {minutes} min · {seconds} sek</p>
      <p className="mt-1 text-xs text-muted-foreground">Odliczanie do odnowienia misji, godz. 00:00 czasu polskiego.</p>
    </section>
  )
}
