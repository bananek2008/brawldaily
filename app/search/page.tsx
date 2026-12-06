import type { Metadata } from 'next'
import { SearchBrowser } from '@/components/search-browser'
import { PageHeader } from '@/components/ui-bits'

export const metadata: Metadata = { title: 'Wyszukiwarka' }

export default function Page() {
  return (
    <>
      <PageHeader title="Wyszukiwarka" lead="Przeszukaj katalog misji i osiągnięć." />
      <SearchBrowser />
    </>
  )
}
