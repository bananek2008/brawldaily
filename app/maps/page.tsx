import { ApiDown } from '@/components/api-down'
import { Card, PageHeader } from '@/components/ui-bits'
import { getRotation, pretty } from '@/lib/server/catalog'

export const metadata = { title: 'Mapy' }

export default async function Page() {
  const rot = await getRotation()
  return (
    <>
      <PageHeader title="Mapy" lead="Mapy z aktualnej rotacji." />
      {!rot ? <ApiDown what="map" /> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rot.map((e) => <li key={`${e.event.id}-${e.startTime}`}><Card><h2 className="font-heading text-lg font-semibold">{e.event.map}</h2><p className="text-sm text-muted-foreground">{pretty(e.event.mode)}</p></Card></li>)}
        </ul>
      )}
    </>
  )
}
