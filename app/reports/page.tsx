import { PageHeader } from '@/components/ui-bits'
import { ReportsView } from '@/components/reports-view'

export const metadata = { title: 'Zgłoszenia' }

export default function Page() {
  return (<><PageHeader title="Zgłoszenia i odwołania" lead="Zgłoś naruszenie zasad albo odwołaj się od decyzji moderacji. Każde zgłoszenie trafia do kolejki i jest odnotowywane w dzienniku audytu." /><ReportsView /></>)
}
