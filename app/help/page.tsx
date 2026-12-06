import Link from 'next/link'
import { Card, PageHeader } from '@/components/ui-bits'

export const metadata = { title: 'Pomoc' }

const ITEMS: [string, string, string][] = [
  ['Zgłoś problem lub naruszenie', 'Formularz zgłoszeń i odwołań od decyzji moderacji.', '/reports'],
  ['Najczęstsze pytania', 'Czym są BC, dlaczego konto jest niepotwierdzone, jak działają rankingi.', '/faq'],
  ['Eksport i usunięcie danych', 'Dostępne w Ustawieniach, sekcja Konto.', '/settings'],
  ['Regulamin i prywatność', 'Zasady korzystania z serwisu.', '/legal/terms'],
]

export default function Page() {
  return (
    <>
      <PageHeader title="Pomoc" lead="Wszystkie sprawy konta i moderacji załatwisz bezpośrednio w serwisie." />
      <ul className="grid gap-3 sm:grid-cols-2">{ITEMS.map(([t, d, h]) => <li key={h}><Link href={h} className="block h-full rounded-3xl border border-border bg-card p-5 hover:bg-secondary"><h2 className="font-heading text-lg font-semibold">{t}</h2><p className="text-sm text-muted-foreground">{d}</p></Link></li>)}</ul>
      <Card className="mt-4"><p className="text-sm text-muted-foreground">BrawlDaily nigdy nie prosi o hasło do gry ani kody weryfikacyjne.</p></Card>
    </>
  )
}
