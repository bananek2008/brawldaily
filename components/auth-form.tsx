'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

const inputClass =
  'h-12 rounded-2xl border border-input bg-background px-4 text-base font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter()
  const next = useSearchParams().get('next')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const isSignUp = mode === 'sign-up'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error } = isSignUp
      ? await authClient.signUp.email({ email, password, name })
      : await authClient.signIn.email({ email, password })
    setLoading(false)
    if (error) {
      setError(isSignUp ? 'Nie udało się utworzyć konta. Sprawdź dane i spróbuj ponownie.' : 'Nieprawidłowy e-mail lub hasło.')
      return
    }
    router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/connect')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {isSignUp && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Nazwa
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        E-mail
        <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Hasło
        <input
          className={inputClass}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <button type="submit" disabled={loading} className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-60">
        {loading ? 'Chwila...' : isSignUp ? 'Utwórz konto' : 'Zaloguj się'}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        {isSignUp ? 'Masz już konto? ' : 'Nie masz konta? '}
        <Link href={isSignUp ? '/sign-in' : '/sign-up'} className="font-semibold text-foreground underline-offset-4 hover:underline">
          {isSignUp ? 'Zaloguj się' : 'Zarejestruj się'}
        </Link>
      </p>
    </form>
  )
}
