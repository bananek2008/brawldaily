import { PageHeader } from '@/components/ui-bits'
import { RankingsView } from '@/components/rankings-view'

export const metadata = { title: 'Rankingi' }

export default function Page() {
  return (<><PageHeader title="Rankingi" lead="Rankingi BrawlDaily, nie rankingi gry. Liczone wyłącznie z aktywności zdobytej w serwisie." /><RankingsView /></>)
}
