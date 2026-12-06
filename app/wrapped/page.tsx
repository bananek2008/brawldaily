import { AnalyticsView } from '@/components/analytics-view'
import { PageHeader } from '@/components/ui-bits'

export const metadata = { title: 'BrawlDaily Wrapped' }

export default async function Page({ searchParams }: { searchParams: Promise<{ okres?: string }> }) {
  const o = (await searchParams).okres
  const days = o === 'rok' ? 365 : o === 'tydzien' ? 7 : 30
  const label = o === 'rok' ? 'ostatnie 365 dni' : o === 'tydzien' ? 'ostatnie 7 dni' : 'ostatnie 30 dni'
  return (
    <>
      <PageHeader title="BrawlDaily Wrapped" lead={`Podsumowanie: ${label}. Liczone z realnych snapshotów i aktywności w serwisie.`}>
        <nav aria-label="Okres" className="flex gap-2 text-sm font-semibold">
          {[['tydzien', 'Tydzień'], ['miesiac', 'Miesiąc'], ['rok', 'Rok']].map(([k, l]) => <a key={k} href={`?okres=${k}`} className="min-h-11 inline-flex items-center rounded-full border border-border bg-card px-4">{l}</a>)}
        </nav>
      </PageHeader>
      <AnalyticsView days={days} wrapped />
    </>
  )
}
