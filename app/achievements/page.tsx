import type { Metadata } from 'next'
import { AchievementsBrowser } from '@/components/achievements-browser'
import { PageHeader } from '@/components/ui-bits'

export const metadata: Metadata = { title: 'Osiągnięcia' }

export default function Page() {
  return (
    <>
      <PageHeader title="Osiągnięcia" lead="Osiągnięcia platformowe BrawlDaily odblokowują się automatycznie po spełnieniu warunku, który serwer umie zweryfikować. Pozostałe są oznaczone jako oczekujące na źródło potwierdzenia." />
      <AchievementsBrowser />
    </>
  )
}
