'use client'

import { useEffect, useRef, useState } from 'react'

function secondsToWarsawMidnight() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Warsaw',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0)
  return 86400 - (get('hour') * 3600 + get('minute') * 60 + get('second'))
}

export function ResetCountdown() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    const update = () => { const end = rootRef.current?.dataset.editorCountdownEnd; setLeft(end ? Math.max(0, Math.floor((new Date(end).getTime() - Date.now()) / 1000)) : secondsToWarsawMidnight()) }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [])
  if (left === null) return <div className="h-14 w-48 animate-pulse rounded-2xl bg-secondary" aria-hidden />
  const h = String(Math.floor(left / 3600)).padStart(2, '0')
  const m = String(Math.floor((left % 3600) / 60)).padStart(2, '0')
  const s = String(left % 60).padStart(2, '0')
  return (
    <div ref={rootRef} data-editor-countdown="true">
      <p className="font-heading text-5xl font-semibold tabular-nums" aria-label={`${h} godzin ${m} minut do resetu`}>
        {h}:{m}:{s}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">do resetu misji dziennych (00:00, Europe/Warsaw)</p>
    </div>
  )
}
