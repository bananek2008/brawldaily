import { notFound } from 'next/navigation'
import { ActivityPing } from '@/components/activity-ping'
import { Card, PageHeader } from '@/components/ui-bits'

const DOCS: Record<string, { title: string; body: string[] }> = {
  privacy: {
    title: 'Polityka prywatności',
    body: [
      'BrawlDaily przechowuje: adres e-mail i nazwę konta (logowanie), nazwę użytkownika i ustawienia prywatności, połączony tag gracza oraz publiczne dane Twojego konta Brawl Stars (trofea, poziom, klub, historia ostatnich bitew), historię BrawlCoins, postęp misji, osiągnięcia, znajomych, ulubione i zgłoszenia.',
      'Dane są używane wyłącznie do działania serwisu: liczenia postępu, rankingów i statystyk. Widoczność profilu, salda, statystyk i osiągnięć ustawiasz w Ustawieniach. Profil „Tylko ja” jest ukryty w rankingach.',
      'W Ustawieniach możesz pobrać eksport swoich danych (JSON) i trwale usunąć konto wraz z historią. Tag gracza nie jest tajny, ale nigdy nie prosimy o hasło ani kod logowania do gry.',
      'Statystyki odwiedzin są zbierane w formie zagregowanej przez Vercel Analytics.',
    ],
  },
  terms: {
    title: 'Regulamin',
    body: [
      'BrawlCoins to wyłącznie wewnętrzne punkty BrawlDaily. Nie mają wartości pieniężnej, nie można ich kupić, sprzedać ani przenieść do gry.',
      'Zabronione jest tworzenie wielu kont w celu zdobywania nagród, automatyzowanie odbioru nagród oraz publikowanie obraźliwych nazw i opisów. Administrator może korygować saldo i ukrywać profile; decyzje można zaskarżyć w sekcji Zgłoszenia.',
    ],
  },
}

export function generateStaticParams() {
  return Object.keys(DOCS).map((doc) => ({ doc }))
}

export default async function Page({ params }: { params: Promise<{ doc: string }> }) {
  const d = DOCS[(await params).doc]
  if (!d) notFound()
  return (
    <>
      <ActivityPing kind="read_legal" />
      <PageHeader title={d.title} />
      <Card className="flex flex-col gap-3 leading-relaxed text-muted-foreground">
        {d.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </Card>
    </>
  )
}
