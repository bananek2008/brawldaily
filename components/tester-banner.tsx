'use client'

import { useEffect, useState } from 'react'

const release = new Date('2027-01-01T00:00:00+01:00').getTime()
function remaining() { return Math.max(0, release - Date.now()) }

export function TesterBanner() {
  const [left, setLeft] = useState(remaining())
  useEffect(() => { const id = window.setInterval(() => setLeft(remaining()), 1000); return () => window.clearInterval(id) }, [])
  const days = Math.floor(left / 86400000)
  const hours = Math.floor(left / 3600000) % 24
  const minutes = Math.floor(left / 60000) % 60
  const seconds = Math.floor(left / 1000) % 60
  return <section className="bd-tester-banner rounded-2xl border p-4" aria-live="polite">
    <p className="text-sm font-black uppercase tracking-wider">Konto testowe · wersja przedpremierowa</p>
    <p className="mt-1 text-sm">Testy zakończą się 1 stycznia 2027 o 00:00 czasu polskiego. Po tej chwili konto przejdzie w tryb tylko do odczytu.</p>
    <p className="mt-3 font-heading text-2xl font-black tabular-nums">{days}d {String(hours).padStart(2,'0')}:{String(minutes).padStart(2,'0')}:{String(seconds).padStart(2,'0')}</p>
  </section>
}
