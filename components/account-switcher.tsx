'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Plus, RefreshCw, UserRound, LogOut } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type DeviceSession = { session: { token: string }; user: { id: string; name: string; email: string } }

export function AccountSwitcher() {
  const [sessions, setSessions] = useState<DeviceSession[]>([])
  const [activeId, setActiveId] = useState('')
  const [authenticated, setAuthenticated] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    const [result, current] = await Promise.all([
      authClient.multiSession.listDeviceSessions(),
      authClient.getSession(),
    ])
    const currentUser = current.data?.user
    const list = Array.isArray(result.data) ? [...(result.data as DeviceSession[])] : []
    const currentToken = current.data?.session?.token
    if (currentUser && currentToken && !list.some((item) => item.session.token === currentToken)) {
      list.unshift({
        session: { token: currentToken },
        user: { id: currentUser.id, name: currentUser.name, email: currentUser.email },
      })
    }
    setAuthenticated(Boolean(currentUser))
    setSessions(list.slice(0, 2))
    setActiveId(currentUser?.id ?? '')
    if (result.error) setError('Nie udało się odczytać listy kont. Spróbuj odświeżyć.')
  }

  useEffect(() => { void load() }, [])

  async function switchTo(token: string) {
    setBusy(true)
    setError('')
    const result = await authClient.multiSession.setActive({ sessionToken: token })
    setBusy(false)
    if (result.error) {
      setError('Nie udało się przełączyć konta. Odśwież listę i spróbuj ponownie.')
      return
    }
    setOpen(false)
    window.location.reload()
  }

  async function removeSession(token: string) {
    if (!window.confirm('Wylogować to konto z tej aplikacji?')) return
    setBusy(true)
    setError('')
    const result = await authClient.multiSession.revoke({ sessionToken: token })
    setBusy(false)
    if (result.error) {
      setError('Nie udało się wylogować tego konta.')
      return
    }
    await load()
    if (sessions.find((item) => item.session.token === token)?.user.id === activeId) {
      window.location.reload()
    }
  }

  if (!authenticated) return null
  const active = sessions.find((item) => item.user.id === activeId)

  return <div className="relative">
    <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Przełącz konto" className="flex min-h-11 items-center gap-2 rounded-xl border border-primary/35 bg-secondary px-3 text-sm font-bold shadow-sm">
      <UserRound className="size-4" aria-hidden />
      <span className="max-w-28 truncate">{active?.user.name ?? 'Moje konto'}</span>
      <ChevronDown className="size-4" aria-hidden />
    </button>
    {open && <div className="bd-account-switcher absolute right-0 top-full z-50 mt-2 w-[min(19rem,88vw)] rounded-2xl border border-primary/35 bg-card p-2 shadow-2xl">
      <p className="px-3 py-2 text-xs font-black uppercase tracking-wider text-muted-foreground">Konta na tym urządzeniu · {sessions.length}/2</p>
      {sessions.map((item) => <div key={item.session.token} className="flex items-center gap-1 rounded-xl hover:bg-secondary">
        <button type="button" disabled={busy || item.user.id === activeId} onClick={() => void switchTo(item.session.token)} className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-3 text-left disabled:opacity-60">
          <span className="min-w-0"><span className="block truncate text-sm font-bold">{item.user.name}</span><span className="block truncate text-xs text-muted-foreground">{item.user.email}</span></span>
          {item.user.id === activeId && <span className="text-xs font-black text-primary">Aktywne</span>}
        </button>
        <button type="button" disabled={busy} onClick={() => void removeSession(item.session.token)} className="mr-1 rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Wyloguj to konto"><LogOut className="size-4" /></button>
      </div>)}
      {sessions.length < 2
        ? <Link href="/sign-in?next=/" className="mt-1 flex min-h-12 items-center gap-2 rounded-xl border-t border-border px-3 text-sm font-black text-primary hover:bg-primary/10"><Plus className="size-4" aria-hidden /> Dodaj drugie konto</Link>
        : <p className="px-3 py-2 text-xs leading-relaxed text-muted-foreground">Limit dwóch kont został osiągnięty. Wyloguj jedno konto, aby dodać inne.</p>}
      {error && <p role="alert" className="px-3 py-2 text-xs text-destructive">{error}</p>}
      <button type="button" onClick={() => { setError(''); void load() }} className="flex min-h-10 w-full items-center gap-2 px-3 text-xs font-semibold text-muted-foreground"><RefreshCw className="size-3.5" aria-hidden /> Odśwież listę</button>
    </div>}
  </div>
}
