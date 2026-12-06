import { PageHeader } from '@/components/ui-bits'
import { FriendsView } from '@/components/friends-view'

export const metadata = { title: 'Znajomi' }

export default function Page() {
  return (<><PageHeader title="Znajomi" lead="Znajomi BrawlDaily są niezależni od znajomych w grze." /><FriendsView /></>)
}
