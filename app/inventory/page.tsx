import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui-bits'
import { InventoryView } from '@/components/inventory-view'

export const metadata: Metadata = { title: 'Ekwipunek' }

export default function InventoryPage() {
  return <><PageHeader title="Mój ekwipunek" lead="Twoje przedmioty z BrawlDaily Market. Wyposażaj piny, spraye, ikonę i tytuł — wybór zapisuje się na Twoim koncie." /><InventoryView /></>
}
