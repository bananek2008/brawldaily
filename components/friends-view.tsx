'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { AuthGate } from './auth-gate'
import { Card } from './ui-bits'
import { fetcher, send } from './use-api'

function Row({ children }: { children: React.ReactNode }) {
  return <li className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary px-4 py-3">{children}</li>
}
const btn = 'min-h-11 rounded-2xl bg-card px-4 text-sm font-semibold border border-border'

function Inner() {
  const { data, mutate } = useSWR<any>('/api/friends', fetcher)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  async function act(body: object, text?: string) {
    const r = await send('/api/friends', 'POST', body)
    setNote(r.ok ? (text ?? 'Zapisano.') : r.status === 429 ? 'Za dużo prób. Poczekaj chwilę.' : 'Nie udało się wykonać akcji.')
    void mutate()
  }
  if (!data) return <p role="status" className="text-sm text-muted-foreground">Ładowanie…</p>
  const Name = ({ x }: { x: any }) => <a className="font-semibold underline-offset-4 hover:underline" href={`/profile/${x.username}`}>{x.display_name} <span className="text-sm font-normal text-muted-foreground">@{x.username}</span></a>
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <h2 className="mb-2 font-heading text-lg font-semibold">Dodaj znajomego</h2>
        <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void act({ action: 'request', username: name }, 'Jeśli taki użytkownik istnieje, zaproszenie zostało wysłane.'); setName('') }}>
          <label className="flex-1"><span className="sr-only">Dokładna nazwa użytkownika</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dokładna nazwa użytkownika" autoCapitalize="none" autoCorrect="off" className="h-12 w-full rounded-2xl border border-input bg-background px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </label>
          <button className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Wyślij zaproszenie</button>
        </form>
        <p role="status" className="mt-2 text-sm text-muted-foreground">{note || 'Znajomi BrawlDaily są niezależni od znajomych w grze. Nie ma wyszukiwania częściowego ani listy użytkowników.'}</p>
      </Card>
      <Card>
        <h2 className="mb-2 font-heading text-lg font-semibold">Zaproszenia ({data.incoming.length})</h2>
        <ul className="flex flex-col gap-2">
          {data.incoming.length === 0 && <li className="text-sm text-muted-foreground">Brak oczekujących zaproszeń.</li>}
          {data.incoming.map((x: any) => (
            <Row key={x.id}><Name x={x} /><span className="flex gap-2"><button className={btn} onClick={() => act({ action: 'accept', id: x.id })}>Akceptuj</button><button className={btn} onClick={() => act({ action: 'decline', id: x.id })}>Odrzuć</button><button className={btn} onClick={() => act({ action: 'block', username: x.username })}>Zablokuj</button></span></Row>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-2 font-heading text-lg font-semibold">Znajomi ({data.friends.length})</h2>
        <ul className="flex flex-col gap-2">
          {data.friends.length === 0 && <li className="text-sm text-muted-foreground">Nie masz jeszcze znajomych.</li>}
          {data.friends.map((x: any) => (
            <Row key={x.id}><Name x={x} /><span className="flex gap-2"><button className={btn} onClick={() => act({ action: 'remove', id: x.id })}>Usuń</button><button className={btn} onClick={() => act({ action: 'block', username: x.username })}>Zablokuj</button></span></Row>
          ))}
        </ul>
      </Card>
      {(data.outgoing.length > 0 || data.blocked.length > 0) && (
        <Card>
          {data.outgoing.length > 0 && <><h2 className="mb-2 font-heading text-lg font-semibold">Wysłane</h2><ul className="mb-4 flex flex-col gap-2">{data.outgoing.map((x: any) => <Row key={x.id}><Name x={x} /><button className={btn} onClick={() => act({ action: 'remove', id: x.id })}>Anuluj</button></Row>)}</ul></>}
          {data.blocked.length > 0 && <><h2 className="mb-2 font-heading text-lg font-semibold">Zablokowani</h2><ul className="flex flex-col gap-2">{data.blocked.map((x: any) => <Row key={x.id}><Name x={x} /><button className={btn} onClick={() => act({ action: 'unblock', id: x.id })}>Odblokuj</button></Row>)}</ul></>}
        </Card>
      )}
      <p className="text-xs text-muted-foreground">Prywatne wiadomości nie są dostępne, dopóki nie ma pełnej moderacji. Treści naruszające zasady zgłoś w sekcji Zgłoszenia.</p>
    </div>
  )
}

export function FriendsView() {
  return <AuthGate reason="Znajomych możesz dodawać po dokładnej nazwie użytkownika.">{() => <Inner />}</AuthGate>
}
