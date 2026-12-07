import Link from 'next/link'
import { ApiDown } from '@/components/api-down'
import { PageHeader } from '@/components/ui-bits'
import { getBrawlers } from '@/lib/server/catalog'
import { getBrawlerAssetMap } from '@/lib/server/brawler-assets'

export const metadata = { title: 'Zadymiarze' }

export default async function Page() {
  const list = await getBrawlers()
  const assets = list ? await getBrawlerAssetMap(list.map((b) => `brawler:${b.id}`)) : {}
  return (
    <>
      <PageHeader title="Zadymiarze" lead="Poznaj zadymiarzy, ich gadżety, wyposażenie, gwiezdne moce i hiperdoładowania." />
      {!list ? <ApiDown what="listy zadymiarzy" /> : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Wszystkich zadymiarzy: <strong className="text-foreground">{list.length}</strong></p>
            <p className="text-xs text-muted-foreground">Wybierz postać, aby zobaczyć jej umiejętności</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {list.map((b) => {
              const art = assets[`brawler:${b.id}`]
              return (
                <li key={b.id}>
                  <Link href={`/brawlers/${b.id}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card transition hover:-translate-y-0.5 hover:border-primary/60 hover:bg-secondary/70">
                    <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-gradient-to-br from-primary/20 via-secondary to-card p-4">
                      {art?.image_data_url ? <img src={art.image_data_url} alt={b.name} loading="lazy" className="size-full object-contain drop-shadow-xl"/> : <span aria-hidden className="text-7xl drop-shadow-xl">{art?.emoji || '🥊'}</span>}
                      <span className="absolute bottom-2 right-2 rounded-full border border-border bg-background/80 px-2 py-1 text-[10px] font-bold text-muted-foreground">#{b.id}</span>
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <h2 className="font-heading text-base font-bold leading-tight sm:text-lg">{b.name}</h2>
                      <p className="mt-2 text-xs text-muted-foreground">{b.gadgets.length} gadżetów · {b.starPowers.length} gwiezdnych mocy</p>
                      <span className="mt-3 inline-flex min-h-9 items-center justify-center rounded-xl bg-primary/10 px-3 text-xs font-bold text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">Zobacz zadymiarza →</span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
