'use client'

import Link from 'next/link'
import { useMe } from './use-api'
import { Card } from './ui-bits'

export function AuthGate({ children, reason = 'Ta sekcja działa na Twoim koncie.' }: { children: (me: NonNullable<ReturnType<typeof useMe>['data']>) => React.ReactNode; reason?: string }) {
  const { data, isLoading } = useMe()
  if (isLoading || !data) return <p className="py-10 text-center text-sm text-muted-foreground" role="status">Ładowanie…</p>
  if (!data.authenticated) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <h2 className="font-heading text-xl font-semibold">Zaloguj się, aby kontynuować</h2>
        <p className="mt-1 text-sm text-muted-foreground">{reason}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link href="/sign-in" className="inline-flex min-h-12 items-center rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Zaloguj się</Link>
          <Link href="/sign-up" className="inline-flex min-h-12 items-center rounded-2xl bg-secondary px-5 font-bold">Załóż konto</Link>
        </div>
      </Card>
    )
  }
  return <>{children(data)}</>
}
