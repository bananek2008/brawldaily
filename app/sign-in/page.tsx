import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/server/session'
import { AuthForm } from '@/components/auth-form'
import { Card, PageHeader } from '@/components/ui-bits'
import { BrandMark } from '@/components/brand-mark'
import { getSiteAssets } from '@/lib/server/site-assets'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Logowanie' }

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [user, params] = await Promise.all([getUser(), searchParams])
  if (user) redirect(params.next && params.next.startsWith('/') && !params.next.startsWith('//') ? params.next : '/connect')
  const siteAssets = await getSiteAssets()
  return (
    <div className="mx-auto max-w-md">
      <div className="mb-4 flex justify-center">{siteAssets.logo ? <img src={siteAssets.logo} alt="Logo BrawlDaily" className="size-20 rounded-[25%] border-[3px] border-black object-cover shadow-[0_12px_30px_rgba(0,0,0,.3)]" /> : <BrandMark className="size-20 rounded-[25%] border-[3px] border-black object-cover shadow-[0_12px_30px_rgba(0,0,0,.3)]" />}</div>
      <PageHeader title="Zaloguj się" lead="Konto BrawlDaily przechowuje Twój połączony tag i postępy." />
      <Card>
        <Suspense>
          <AuthForm mode="sign-in" />
        </Suspense>
      </Card>
    </div>
  )
}
