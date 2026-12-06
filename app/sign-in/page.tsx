import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm } from '@/components/auth-form'
import { Card, PageHeader } from '@/components/ui-bits'

export const metadata: Metadata = { title: 'Logowanie' }

export default function Page() {
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Zaloguj się" lead="Konto BrawlDaily przechowuje Twój połączony tag i postępy." />
      <Card>
        <Suspense>
          <AuthForm mode="sign-in" />
        </Suspense>
      </Card>
    </div>
  )
}
