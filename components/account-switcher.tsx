'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Plus, RefreshCw, UserRound, LogOut } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type DeviceSession = { session: { token: string }; user: { id: string; name: string; email: string } }

export function AccountSwitcher({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [sessions, setSessions] = useState<DeviceSession[]>([])
  const [activeId, setActiveId] = useState('')
  const [loaded, setLoaded] = useState(false)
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
      list.unshift({ session: { token: currentToken }, user: { id: currentUser.id, name: currentUser.name, email: currentUser.email } })
    }
    setSessions(list.slice(0, 2))
    setActiveId(currentUser?.id ?? '')
    if (result.error) setError('Nie udało się odczytać listy kont. Spróbuj odświeżyć.')
  }

  useEffect(() => {
    if (open && !loaded) {
      setLoaded(true)
      void load()
    }
  }, [open, loaded])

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
    const removedActive = sessions.find((item) => item.session.token === token)?.user.id === activeId
    await load()
    if (removedActive) window.location.reload()
  }

  if (!isAuthenticated) return null
  const active = sessions.find((item) => item.user.id === activeId)

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-haspopup="dialog" aria-label="Przełącz konto" className="bd-account-trigger flex min-h-11 items-center gap-2 rounded-2xl border px-3 text-sm font-bold shadow-sm">
        <UserRound className="size-4" aria-hidden />
        <span className="max-w-28 truncate">{active?.user.name ?? 'Moje konto'}</span>
        <ChevronDown className={`size-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="bd-account-switcher absolute right-0 top-full z-50 mt-2 w-[min(20rem,90vw)] rounded-3xl border p-3 shadow-2xl" role="dialog" aria-label="Konta na tym urządzeniu">
          <div className="flex items-center justify-between gap-3 px-2 pb-3">
            <div>
              <p className="text-sm font-black">Twoje konta</p>
              <p className="text-xs text-muted-foreground">Na tym urządzeniu · {sessions.length}/2</p>
            </div>
            <span className="flex size-9 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary"><UserRound className="size-4" /></span>
          </div>
          <div className="flex flex-col gap-2">
            {sessions.map((item) => (
              <div key={item.session.token} className={`bd-account-session flex items-center gap-2 rounded-2xl border p-2 ${item.user.id === activeId ? 'is-active' : ''}`}>
                <button type="button" disabled={busy || item.user.id === activeId} onClick={() => void switchTo(item.session.token)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/5 disabled:cursor-default">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><UserRound className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold">{item.user.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.user.email}</span>
                  </span>
                  {item.user.id === activeId && <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="size-4" /></span>}
                </button>
                <button type="button" disabled={busy} onClick={() => void removeSession(item.session.token)} className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-transparent text-muted-foreground transition-colors hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive disabled:opacity-40" aria-label={`Wyloguj konto ${item.user.name}`}><LogOut className="size-4" /></button>
              </div>
            ))}
          </div>
          {sessions.length < 2 ? (
            <Link href="/sign-in?next=/" className="bd-account-action mt-3 flex min-h-12 items-center gap-2 rounded-2xl border px-3 text-sm font-extrabold"><Plus className="size-4" aria-hidden /> Dodaj drugie konto</Link>
          ) : (
            <p className="mt-3 rounded-2xl border border-dashed border-border bg-secondary/60 px-3 py-3 text-xs leading-relaxed text-muted-foreground">Limit dwóch kont został osiągnięty. Wyloguj jedno konto, aby dodać inne.</p>
          )}
          {error && <p role="alert" className="mt-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
          <button type="button" onClick={() => { setError(''); void load() }} className="bd-account-refresh mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-bold"><RefreshCw className="size-3.5" aria-hidden /> Odśwież listę</button>
        </div>
      )}
    </div>
  )
}
