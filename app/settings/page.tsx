import type { Metadata } from 'next'
import { SettingsPanel } from '@/components/settings-panel'
import { AccountSettings } from '@/components/account-settings'
import { PageHeader } from '@/components/ui-bits'

export const metadata: Metadata = { title: 'Ustawienia' }

export default function Page() {
  return (
    <>
      <PageHeader title="Ustawienia" lead="Dostosuj wygląd i dostępność." />
      <SettingsPanel />
      <div className="mt-8"><h2 className="mb-3 font-heading text-2xl font-semibold">Konto</h2><AccountSettings /></div>
    </>
  )
}
