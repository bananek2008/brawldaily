import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui-bits'
import { MarketView } from '@/components/market-view'

export const metadata: Metadata = { title: 'BrawlDaily Market' }

export default function MarketPage() {
  return (
    <>
      <PageHeader
        title="BrawlDaily Market"
        lead="Odkrywaj rotujące oferty, kolekcje i zestawy. Wyposażone kosmetyki mogą zwiększać nagrody BrawlCoins."
      />
      <MarketView />
    </>
  )
}
