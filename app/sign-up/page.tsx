import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm } from '@/components/auth-form'
import { Card, PageHeader } from '@/components/ui-bits'
import { BrandMark } from '@/components/brand-mark'
import { getSiteAssets } from '@/lib/server/site-assets'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Rejestracja' }

export default async function Page() {
  const siteAssets = await getSiteAssets()
  return (
    <div className="mx-auto max-w-md">
      <div className="mb-4 flex justify-center">{siteAssets.logo ? <img src={siteAssets.logo} alt="Logo BrawlDaily" className="size-20 rounded-[25%] border-[3px] border-black object-cover shadow-[0_12px_30px_rgba(0,0,0,.3)]" /> : <BrandMark className="size-20 rounded-[25%] border-[3px] border-black object-cover shadow-[0_12px_30px_rgba(0,0,0,.3)]" />}</div>
      <PageHeader title="Załóż konto" lead="E-mail i hasło wystarczą. Nigdy nie prosimy o dane logowania do gry." />
      <Card>
        <Suspense>
          <AuthForm mode="sign-up" />
        </Suspense>
      </Card>
    </div>
  )
}
