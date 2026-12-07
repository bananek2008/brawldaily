import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui-bits'
import { MarketView } from '@/components/market-view'

export const metadata: Metadata = { title: 'BrawlDaily Market' }

export default function MarketPage() {
  return (
    <>
      <PageHeader
        title="BrawlDaily Market"
        lead="Wymieniaj BrawlCoins na piny, spraye, ikony profilu i tytuły. Każdy zakup jest przypisany do Twojego konta."
      />
      <MarketView />
    </>
  )
}
