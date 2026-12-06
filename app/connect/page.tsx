import type { Metadata } from 'next'
import { ConnectForm } from '@/components/connect-form'
import { Card, PageHeader } from '@/components/ui-bits'

export const metadata: Metadata = { title: 'Połącz konto' }

const STATUSES = ['Brak połączenia', 'Znaleziono', 'Własność niepotwierdzona', 'Weryfikacja w toku', 'Zweryfikowane', 'Wygasłe', 'Odłączone', 'Chwilowo niedostępne']

export default function Page() {
  return (
    <>
      <PageHeader title="Połącz konto Brawl Stars" lead="Wpisz tag gracza, aby pobierać publiczne dane swojego konta." />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <ConnectForm />
        </Card>
        <Card className="flex flex-col gap-3 text-sm leading-relaxed">
          <h2 className="font-heading text-lg font-semibold">Zasady bezpieczeństwa</h2>
          <ul className="list-disc pl-5 text-muted-foreground">
            <li>Tag nie jest dowodem własności. Bez wiarygodnej metody weryfikacji konto zostaje „znalezione / niepotwierdzone” i nie dostaje odznaki.</li>
            <li>BrawlDaily nigdy nie prosi o hasło do gry, kody 2FA ani tokeny logowania.</li>
          </ul>
          <h3 className="font-semibold">Statusy połączenia</h3>
          <ul className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <li key={s} className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">{s}</li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
