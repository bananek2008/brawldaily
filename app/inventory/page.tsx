import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui-bits'
import { InventoryView } from '@/components/inventory-view'

export const metadata: Metadata = { title: 'Ekwipunek' }

export default function InventoryPage() {
  return <><PageHeader title="Mój ekwipunek" lead="Twoja kolekcja kosmetyków. Wyposażaj przedmioty, aktywuj bonusy BC i personalizuj wygląd profilu — wszystko zapisuje się na koncie." /><InventoryView /></>
}
