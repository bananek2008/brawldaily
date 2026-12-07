'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Plus, RefreshCw, UserRound, LogOut } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type DeviceSession = { session: { token: string }; user: { id: string; name: string; email: string } }

export function AccountSwitcher() {
  const [sessions, setSessions] = useState<DeviceSession[]>([])
  const [activeId, setActiveId] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function load() {
    const result = await authClient.multiSession.listDeviceSessions()
    if (result.data) {
      const list = result.data as DeviceSession[]
      setSessions(list)
      const current = await authClient.getSession()
      setActiveId(current.data?.user?.id ?? '')
    }
  }

  useEffect(() => { void load() }, [])

  async function switchTo(token: string) {
    setBusy(true)
    const result = await authClient.multiSession.setActive({ sessionToken: token })
    setBusy(false)
    if (!result.error) { setOpen(false); window.location.reload() }
  }

  async function removeSession(token: string) {
    if (!window.confirm('Wylogować to konto z tej aplikacji?')) return
    setBusy(true)
    const result = await authClient.multiSession.revoke({ sessionToken: token })
    setBusy(false)
    if (!result.error) { await load(); window.location.reload() }
  }

  if (!sessions.length) return null
  return <div className="relative">
    <button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-label="Przełącz konto" className="flex min-h-11 items-center gap-2 rounded-xl border border-border bg-secondary px-3 text-sm font-bold">
      <UserRound className="size-4" aria-hidden/><span className="max-w-28 truncate">{sessions.find(s=>s.user.id===activeId)?.user.name ?? 'Konta'}</span><ChevronDown className="size-4" aria-hidden/>
    </button>
    {open && <div className="bd-account-switcher absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-primary/30 bg-card p-2 shadow-2xl">
      <p className="px-3 py-2 text-xs font-black uppercase tracking-wider text-muted-foreground">Konta na tym urządzeniu · {sessions.length}/2</p>
      {sessions.map(item=><div key={item.session.token} className="flex items-center gap-1 rounded-xl hover:bg-secondary">
        <button type="button" disabled={busy || item.user.id===activeId} onClick={()=>void switchTo(item.session.token)} className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-3 text-left disabled:opacity-60"><span className="min-w-0"><span className="block truncate text-sm font-bold">{item.user.name}</span><span className="block truncate text-xs text-muted-foreground">{item.user.email}</span></span>{item.user.id===activeId && <span className="text-xs font-black text-primary">Aktywne</span>}</button>
        <button type="button" disabled={busy} onClick={()=>void removeSession(item.session.token)} className="mr-1 rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Wyloguj to konto"><LogOut className="size-4"/></button>
      </div>)}
      {sessions.length < 2 ? <Link href="/sign-in?next=/" className="mt-1 flex min-h-11 items-center gap-2 rounded-xl border-t border-border px-3 text-sm font-bold text-primary"><Plus className="size-4" aria-hidden/> Dodaj drugie konto</Link> : <p className="px-3 py-2 text-xs text-muted-foreground">Limit dwóch kont został osiągnięty. Wyloguj jedno konto, aby dodać inne.</p>}
      <button type="button" onClick={()=>void load()} className="flex min-h-10 w-full items-center gap-2 px-3 text-xs font-semibold text-muted-foreground"><RefreshCw className="size-3.5" aria-hidden/> Odśwież listę</button>
    </div>}
  </div>
}
