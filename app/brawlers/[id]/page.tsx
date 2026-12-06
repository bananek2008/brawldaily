import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActivityPing } from '@/components/activity-ping'
import { ApiDown } from '@/components/api-down'
import { FavoriteButton } from '@/components/favorite-button'
import { Card, PageHeader } from '@/components/ui-bits'
import { getBrawlers } from '@/lib/server/catalog'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const list = await getBrawlers()
  if (!list) return <ApiDown what="danych zadymiarza" />
  const b = list.find((x) => String(x.id) === id)
  if (!b) notFound()
  const group = (title: string, items: { id: number; name: string }[] | undefined) => (
    <Card><h2 className="mb-2 font-heading text-lg font-semibold">{title}</h2>{items?.length ? <ul className="flex flex-col gap-1 text-sm">{items.map((i) => <li key={i.id}>{i.name}</li>)}</ul> : <p className="text-sm text-muted-foreground">Brak danych.</p>}</Card>
  )
  return (
    <>
      <ActivityPing kind="view_brawler" />
      <Link href="/brawlers" className="mb-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">← Zadymiarze</Link>
      <PageHeader title={b.name} lead="Dane zadymiarza."><div><FavoriteButton kind="brawler" itemId={String(b.id)} label={b.name} /></div></PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">{group('Gadżety', b.gadgets)}{group('Moce gwiazdy', b.starPowers)}{group('Gadżety pomocnicze', b.gears)}</div>
    </>
  )
}
