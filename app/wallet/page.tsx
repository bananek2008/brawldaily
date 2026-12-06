import { PageHeader } from '@/components/ui-bits'
import { WalletView } from '@/components/wallet-view'

export const metadata = { title: 'BrawlCoins' }

export default function Page() {
  return (<><PageHeader title="BrawlCoins" lead="Księga transakcji jest tylko dopisywana: korekty to nowe wpisy, a każda nagroda ma powód i saldo po operacji." /><WalletView /></>)
}
