'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { AuthGate } from './auth-gate'
import { Card } from './ui-bits'
import { CustomSelect } from './custom-select'
import { fetcher, send } from './use-api'

const STATUS: Record<string, string> = { open: 'Oczekuje na przegląd', actioned: 'Rozpatrzone – podjęto działania', dismissed: 'Rozpatrzone – bez działań' }

function Inner() {
  const { data, mutate } = useSWR<any>('/api/reports', fetcher)
  const [type, setType] = useState('profile')
  const [target, setTarget] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const field = 'w-full rounded-2xl border border-input bg-background px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring'
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <h2 className="mb-3 font-heading text-lg font-semibold">Nowe zgłoszenie lub odwołanie</h2>
        <form className="flex flex-col gap-3" onSubmit={async (e) => {
          e.preventDefault()
          const r = await send('/api/reports', 'POST', { targetType: type, targetId: target, reason })
          setNote(r.ok ? 'Zgłoszenie przyjęte. Dziękujemy.' : r.status === 429 ? 'Za dużo zgłoszeń. Spróbuj później.' : 'Sprawdź pola: opis musi mieć co najmniej 10 znaków.')
          if (r.ok) { setReason(''); setTarget(''); void mutate() }
        }}>
          <label className="flex flex-col gap-1 text-sm font-semibold">Rodzaj
            <CustomSelect ariaLabel='Rodzaj zgłoszenia' value={type} onChange={setType} className={`${field} h-12`} options={[{value:'profile',label:'Profil użytkownika'},{value:'user',label:'Zachowanie użytkownika'},{value:'appeal',label:'Odwołanie od decyzji moderacji'},{value:'other',label:'Inne'}]} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Nazwa użytkownika lub numer decyzji
            <input value={target} onChange={(e) => setTarget(e.target.value)} required maxLength={60} className={`${field} h-12`} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Opis
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} required minLength={10} maxLength={1000} rows={4} className={`${field} py-3`} />
          </label>
          <button className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Wyślij</button>
          <p role="status" className="text-sm text-muted-foreground">{note}</p>
        </form>
      </Card>
      <Card>
        <h2 className="mb-2 font-heading text-lg font-semibold">Twoje zgłoszenia</h2>
        <ul className="flex flex-col gap-2">
          {!data?.items?.length && <li className="text-sm text-muted-foreground">Brak zgłoszeń.</li>}
          {data?.items?.map((r: any) => (
            <li key={r.id} className="rounded-2xl bg-secondary px-4 py-3 text-sm">
              <p className="font-semibold">#{r.id} · {r.target_id} · {STATUS[r.status]}</p>
              <p className="text-muted-foreground">{r.reason}</p>
              {r.resolution && <p className="mt-1">Decyzja: {r.resolution}</p>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

export function ReportsView() {
  return <AuthGate reason="Zgłoszenia są powiązane z kontem, by zapobiegać nadużyciom.">{() => <Inner />}</AuthGate>
}
