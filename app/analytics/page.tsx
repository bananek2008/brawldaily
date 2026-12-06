import { AnalyticsView } from '@/components/analytics-view'
import { PageHeader } from '@/components/ui-bits'

export const metadata = { title: 'Statystyki' }

export default function Page() {
  return (<><PageHeader title="Statystyki" lead="Wykres powstaje z regularnych snapshotów Twojego połączonego konta. Brakujące dane są pokazane jako brak danych, nie jako zera." /><AnalyticsView days={90} /></>)
}
