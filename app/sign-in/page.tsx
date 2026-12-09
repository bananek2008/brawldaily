import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm } from '@/components/auth-form'
import { Card, PageHeader } from '@/components/ui-bits'
import { BrandMark } from '@/components/brand-mark'

export const metadata: Metadata = { title: 'Logowanie' }

export default function Page() {
  return (
    <div className="mx-auto max-w-md">
      <div className="mb-4 flex justify-center"><BrandMark className="size-20 rounded-[25%] border-[3px] border-black object-cover shadow-[0_12px_30px_rgba(0,0,0,.3)]" /></div>
      <PageHeader title="Zaloguj się" lead="Konto BrawlDaily przechowuje Twój połączony tag i postępy." />
      <Card>
        <Suspense>
          <AuthForm mode="sign-in" />
        </Suspense>
      </Card>
    </div>
  )
}
