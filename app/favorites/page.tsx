import { PageHeader } from '@/components/ui-bits'
import { FavoritesView } from '@/components/favorites-view'

export const metadata = { title: 'Ulubione' }

export default function Page() {
  return (<><PageHeader title="Ulubione" lead="Elementy, do których chcesz wracać, zsynchronizowane między urządzeniami." /><FavoritesView /></>)
}
