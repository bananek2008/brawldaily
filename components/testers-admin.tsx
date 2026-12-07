'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Card } from './ui-bits'
import { fetcher, send } from './use-api'

type Tester = { user_id: string; email: string; name: string; created_at: string; must_change_password: boolean }

export function TestersAdmin() {
  const { data, mutate, isLoading } = useSWR<{ testers: Tester[] }>('/api/admin/testers', fetcher)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [notice, setNotice] = useState('')
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [busy, setBusy] = useState(false)

  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setNotice(''); setTemporaryPassword('')
    const result = await send<any>('/api/admin/testers', 'POST', { email, name })
    setBusy(false)
    if (!result.ok) { setNotice(result.data.error === 'admin_cannot_be_tester' ? 'Administrator nie może otrzymać roli testera.' : 'Nie udało się dodać testera. Sprawdź adres Gmail.') ; return }
    setNotice(result.data.createdAccount ? 'Utworzono konto testera. Przekaż hasło jednorazowe bezpiecznym kanałem.' : 'Przypisano rolę do istniejącego konta. Hasło pozostało bez zmian.')
    setTemporaryPassword(result.data.temporaryPassword ?? '')
    setEmail(''); setName(''); await mutate()
  }

  async function remove(userId: string) {
    if (!confirm('Usunąć uprawnienie testera? Samo konto i jego dane pozostaną w bazie.')) return
    const result = await send('/api/admin/testers', 'DELETE', { userId })
    setNotice(result.ok ? 'Usunięto rolę testera.' : 'Nie udało się usunąć roli.')
    await mutate()
  }

  return <div className="flex flex-col gap-4">
    <Card>
      <h2 className="font-heading text-lg font-semibold">Dodaj konto testera</h2>
      <p className="mt-1 text-sm text-muted-foreground">Nowe konto otrzyma wygenerowane hasło tymczasowe. Dla istniejącego konta przypisywana jest wyłącznie rola — hasło nie jest resetowane.</p>
      <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Imię / nazwa<input required value={name} onChange={e=>setName(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3" /></label>
        <label className="text-sm font-semibold">Adres Gmail<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="tester@gmail.com" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3" /></label>
        <button disabled={busy} className="min-h-11 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-60 sm:col-span-2">{busy ? 'Tworzenie…' : 'Dodaj testera'}</button>
      </form>
      {notice && <p role="status" className="mt-3 text-sm">{notice}</p>}
      {temporaryPassword && <div className="mt-3 rounded-xl border border-primary/40 bg-secondary p-3"><p className="text-xs font-bold uppercase">Hasło tymczasowe — pokaże się tylko teraz</p><p className="mt-1 break-all font-mono text-lg">{temporaryPassword}</p><button type="button" onClick={()=>navigator.clipboard.writeText(temporaryPassword)} className="mt-2 text-sm font-bold underline">Kopiuj hasło</button></div>}
    </Card>
    <Card>
      <div className="flex items-center justify-between gap-2"><h2 className="font-heading text-lg font-semibold">Lista testerów</h2><span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold">{data?.testers.length ?? 0}</span></div>
      {isLoading ? <p className="mt-3 text-sm text-muted-foreground">Ładowanie…</p> : <ul className="mt-3 flex flex-col gap-2">{(data?.testers ?? []).map(t=><li key={t.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/60 p-3"><div className="min-w-0"><p className="break-all font-semibold">{t.email}</p><p className="text-xs text-muted-foreground">{t.name} · dodano {new Date(t.created_at).toLocaleDateString('pl-PL')}{t.must_change_password ? ' · wymaga zmiany hasła' : ''}</p></div><button type="button" onClick={()=>remove(t.user_id)} className="min-h-10 rounded-xl border border-destructive/40 px-3 text-sm font-bold text-destructive">Usuń rolę</button></li>)}</ul>}
    </Card>
  </div>
}
