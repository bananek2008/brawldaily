'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { authClient } from '@/lib/auth-client'

export function normalizeTag(input: string) {
  return input.trim().toUpperCase().replace(/O/g, '0').replace(/^#*/, '')
}

const TAG_RE = /^[0289PYLQGRJCUV]{3,15}$/

type Linked = {
  tag: string
  name: string
  trophies: number | null
  expLevel: number | null
  clubName: string | null
  status: string
}
type State = { authenticated: boolean; linked: Linked | null }

const fetcher = (url: string) => fetch(url).then((r) => r.json() as Promise<State>)

const ERRORS: Record<string, string> = {
  invalid: 'Nieprawidłowy tag. Dozwolone znaki: 0289PYLQGRJCUV (3–15 znaków).',
  not_found: 'Nie znaleziono gracza o takim tagu.',
  rate_limited: 'Zbyt wiele zapytań. Spróbuj za chwilę.',
  unavailable: 'Dane Brawl Stars są chwilowo niedostępne. Spróbuj ponownie za chwilę.',
  auth: 'Sesja wygasła. Zaloguj się ponownie.',
}

export function ConnectForm() {
  const { data, mutate, isLoading } = useSWR('/api/connect', fetcher)
  const { data: session } = authClient.useSession()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [verifyMsg, setVerifyMsg] = useState('')
  const tag = normalizeTag(value)
  const valid = TAG_RE.test(tag)

  if (isLoading) return <p className="text-sm text-muted-foreground">Ładowanie...</p>

  if (!data?.authenticated) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Aby zapisać tag i pobierać dane, najpierw zaloguj się do BrawlDaily.
        </p>
        <Link href="/sign-in?next=/connect" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-primary px-5 font-bold text-primary-foreground">
          Zaloguj się
        </Link>
        <Link href="/sign-up?next=/connect" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-border px-5 font-bold">
          Załóż konto
        </Link>
      </div>
    )
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!valid) return setError(ERRORS.invalid)
    setBusy(true)
    const res = await fetch('/api/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag }),
    })
    const json = await res.json()
    setBusy(false)
    if (!res.ok) return setError(ERRORS[json.error] ?? ERRORS.unavailable)
    setValue('')
    mutate({ authenticated: true, linked: json.linked }, false)
  }

  async function verify(action: 'start' | 'check') {
    setBusy(true)
    setVerifyMsg('')
    const res = await fetch('/api/connect/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const json = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return setVerifyMsg(res.status === 503 ? ERRORS.unavailable : 'Nie udało się zweryfikować. Spróbuj ponownie.')
    if (action === 'check' && !json.changed) setVerifyMsg('Ikona nadal jest ta sama. Zmień ją w grze i spróbuj ponownie za chwilę.')
    mutate()
  }

  async function unlink() {
    setBusy(true)
    await fetch('/api/connect', { method: 'DELETE' })
    setBusy(false)
    mutate({ authenticated: true, linked: null }, false)
  }

  async function signOut() {
    await authClient.signOut()
    mutate({ authenticated: false, linked: null }, false)
  }

  return (
    <div className="flex flex-col gap-4">
      {data.linked && (
        <div className="rounded-2xl border border-border bg-secondary p-4 text-sm">
          <p className="font-heading text-lg font-semibold">{data.linked.name}</p>
          <p className="text-muted-foreground">#{data.linked.tag}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            <div><dt className="text-muted-foreground">Trofea</dt><dd className="font-bold">{data.linked.trophies ?? '—'}</dd></div>
            <div><dt className="text-muted-foreground">Poziom</dt><dd className="font-bold">{data.linked.expLevel ?? '—'}</dd></div>
            <div><dt className="text-muted-foreground">Klub</dt><dd className="font-bold">{data.linked.clubName ?? '—'}</dd></div>
          </dl>
          <p className="mt-3 inline-flex rounded-full bg-background px-3 py-1 text-xs font-semibold">
            {data.linked.status === 'verified' ? 'Zweryfikowane' : data.linked.status === 'pending' ? 'Weryfikacja w toku' : 'Znaleziono, własność niepotwierdzona'}
          </p>
          {data.linked.status !== 'verified' && (
            <div className="mt-3 flex flex-col gap-2 rounded-xl bg-background p-3">
              {data.linked.status === 'pending' ? (
                <>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Wejdź do Brawl Stars i zmień ikonę profilu na dowolną inną. Odczekaj chwilę i kliknij poniżej.
                  </p>
                  <button onClick={() => verify('check')} disabled={busy} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">
                    Sprawdź ikonę
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Potwierdź własność konta: zapamiętamy Twoją obecną ikonę, a Ty zmienisz ją w grze.
                  </p>
                  <button onClick={() => verify('start')} disabled={busy} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">
                    Zweryfikuj zmianą ikony
                  </button>
                </>
              )}
              {verifyMsg && <p aria-live="polite" className="text-xs text-destructive">{verifyMsg}</p>}
            </div>
          )}
          <div>
            <button onClick={unlink} disabled={busy} className="mt-3 text-sm font-semibold text-destructive underline-offset-4 hover:underline">
              Odłącz konto
            </button>
          </div>
        </div>
      )}

      <form noValidate onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {data.linked ? 'Zmień tag gracza' : 'Tag gracza'}
          <input
            value={value}
            onChange={(e) => { setValue(e.target.value); setError('') }}
            placeholder="#PGL0GQY98"
            autoComplete="off"
            autoCapitalize="characters"
            aria-invalid={!!error}
            aria-describedby="tag-msg"
            className="h-12 rounded-2xl border border-input bg-background px-4 text-base font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <p id="tag-msg" aria-live="polite" className={`text-sm ${error ? 'text-destructive' : 'text-muted-foreground'}`}>
          {error || (value ? `Znormalizowany tag: #${tag}` : 'Tag jest identyfikatorem, nie dowodem własności konta.')}
        </p>
        <button type="submit" disabled={busy} className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-60">
          {busy ? 'Sprawdzanie...' : 'Sprawdź i zapisz tag'}
        </button>
      </form>

      <p className="text-xs text-muted-foreground">
        Zalogowano jako {session?.user?.email}.{' '}
        <button onClick={signOut} className="font-semibold underline-offset-4 hover:underline">Wyloguj</button>
      </p>
    </div>
  )
}
