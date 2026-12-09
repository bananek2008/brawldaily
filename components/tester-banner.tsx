'use client'

import { useEffect, useState } from 'react'

const release = new Date('2027-01-01T00:00:00+01:00').getTime()
function remaining() { return Math.max(0, release - Date.now()) }

export function TesterBanner() {
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    setLeft(remaining())
    const id = window.setInterval(() => setLeft(remaining()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const days = left === null ? '--' : String(Math.floor(left / 86400000))
  const hours = left === null ? '--' : String(Math.floor(left / 3600000) % 24).padStart(2, '0')
  const minutes = left === null ? '--' : String(Math.floor(left / 60000) % 60).padStart(2, '0')
  const seconds = left === null ? '--' : String(Math.floor(left / 1000) % 60).padStart(2, '0')
  return (
    <section className="bd-tester-banner rounded-2xl border p-4 sm:p-5" aria-live="off">
      <p className="text-sm font-black uppercase tracking-wider">Premiera BrawlDaily · 1 stycznia 2027</p>
      <p className="mt-1 text-sm">Start nastąpi dokładnie o północy z 31 grudnia 2026 na 1 stycznia 2027 (00:00 czasu polskiego). Do premiery BrawlDaily jest dostępne wyłącznie dla administratora i zaproszonych testerów.</p>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Do premiery</span>
        <span className="font-heading text-2xl font-black tabular-nums sm:text-3xl">{days} dni · {hours} godz · {minutes} min · {seconds} sek</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Po premierze konta testowe przejdą w tryb tylko do odczytu.</p>
    </section>
  )
}
