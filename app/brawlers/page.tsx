import Link from 'next/link'
import { ApiDown } from '@/components/api-down'
import { PageHeader } from '@/components/ui-bits'
import { getBrawlers } from '@/lib/server/catalog'

export const metadata = { title: 'Zadymiarze' }

export default async function Page() {
  const list = await getBrawlers()
  return (
    <>
      <PageHeader title="Zadymiarze" lead="Wszyscy zadymiarze w jednym miejscu." />
      {!list ? <ApiDown what="listy zadymiarzy" /> : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">Liczba zadymiarzy: {list.length}</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((b) => (
              <li key={b.id}><Link href={`/brawlers/${b.id}`} className="flex min-h-16 h-full flex-col justify-center rounded-3xl border border-border bg-card p-4 hover:bg-secondary"><span className="font-heading text-lg font-semibold">{b.name}</span><span className="text-xs text-muted-foreground">{b.gadgets.length} gadżety · {b.starPowers.length} moce</span></Link></li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
