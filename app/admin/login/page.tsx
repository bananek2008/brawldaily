import Link from 'next/link'
import { Card, PageHeader } from '@/components/ui-bits'

export const metadata = { title: 'Logowanie administratora', robots: { index: false } }

export default function Page() {
  return (
    <>
      <PageHeader title="Logowanie administratora" lead="Administrator loguje się zwykłym kontem, któremu serwer nadał rolę." />
      <Card className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
        <p>Dostęp do panelu mają tylko konta administratorów. Każde działanie w panelu jest dodatkowo sprawdzane po stronie serwera.</p>
        <p>Uwierzytelnianie wieloskładnikowe dla kont nie jest jeszcze włączone, dlatego używaj długiego, unikalnego hasła.</p>
        <div className="flex gap-3"><Link href="/sign-in" className="inline-flex min-h-12 items-center rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Zaloguj się</Link><Link href="/admin" className="inline-flex min-h-12 items-center rounded-2xl bg-secondary px-5 font-bold">Panel</Link></div>
      </Card>
    </>
  )
}
