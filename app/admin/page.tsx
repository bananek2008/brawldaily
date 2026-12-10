import { AdminPanel } from '@/components/admin-panel'
import { PageHeader } from '@/components/ui-bits'

export const metadata = { title: 'Panel administratora', robots: { index: false } }

export default function Page() {
  return (<div data-no-translate="true"><PageHeader title="Panel administratora" lead="Dostęp ma wyłącznie konto z adresem e-mail wpisanym po stronie serwera. Każda akcja trafia do dziennika audytu." /><AdminPanel /></div>)
}
