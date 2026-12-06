import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm } from '@/components/auth-form'
import { Card, PageHeader } from '@/components/ui-bits'

export const metadata: Metadata = { title: 'Rejestracja' }

export default function Page() {
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Załóż konto" lead="E-mail i hasło wystarczą. Nigdy nie prosimy o dane logowania do gry." />
      <Card>
        <Suspense>
          <AuthForm mode="sign-up" />
        </Suspense>
      </Card>
    </div>
  )
}
