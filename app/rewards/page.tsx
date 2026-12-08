import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui-bits'
import { RewardsView } from '@/components/rewards-view'
import { AuthGate } from '@/components/auth-gate'
export const metadata: Metadata = { title: 'Drop i Boxy' }
export default function RewardsPage(){return <><PageHeader title="Drop i Boxy" lead="Odbieraj nagrody, zbieraj BrawlKeys i fragmenty oraz sprawdzaj historię zdobytych zasobów."/><AuthGate reason="System nagród jest dostępny po zalogowaniu.">{()=> <RewardsView/>}</AuthGate></>}
