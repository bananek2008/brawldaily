import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActivityPing } from '@/components/activity-ping'
import { ApiDown } from '@/components/api-down'
import { FavoriteButton } from '@/components/favorite-button'
import { Card, PageHeader } from '@/components/ui-bits'
import { getBrawlers } from '@/lib/server/catalog'
import { getBrawlerAssetMap } from '@/lib/server/brawler-assets'

type Ability = { id: number; name: string }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const list = await getBrawlers()
  if (!list) return <ApiDown what="danych zadymiarza" />
  const b = list.find((x) => String(x.id) === id)
  if (!b) notFound()
  const assetKeys = [`brawler:${b.id}`, `hypercharge:${b.id}`, ...b.gadgets.map((x) => `gadget:${b.id}:${x.id}`), ...(b.gears ?? []).map((x) => `gear:${b.id}:${x.id}`), ...b.starPowers.map((x) => `star_power:${b.id}:${x.id}`)]
  const assets = await getBrawlerAssetMap(assetKeys)

  const artwork = (key: string, fallback: string, alt: string, size = 'size-16') => {
    const saved = assets[key]
    return <div className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary text-4xl`}>
      {saved?.image_data_url ? <img src={saved.image_data_url} alt={alt} className="size-full object-contain p-1" /> : <span aria-hidden>{saved?.emoji || fallback}</span>}
    </div>
  }
  const abilityGroup = (title: string, type: 'gadget'|'gear'|'star_power', items: Ability[], fallback: string, description: string) => (
    <Card className="h-full">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold">{title}</h2>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">{items.length}</span>
      </div>
      {items.length ? <ul className="flex flex-col gap-2">{items.map((item) => {
        const key = `${type}:${b.id}:${item.id}`
        return <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-border bg-secondary/60 p-3">
          {artwork(key, fallback, item.name, 'size-14')}
          <span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{type==='gadget'?'Gadżet':type==='gear'?'Wyposażenie':'Gwiezdna moc'}</span><strong className="block text-sm leading-snug">{item.name}</strong></span>
        </li>
      })}</ul> : <p className="rounded-2xl bg-secondary/50 p-4 text-sm text-muted-foreground">{description}</p>}
    </Card>
  )

  const hyper = assets[`hypercharge:${b.id}`]
  const hyperName = hyper?.label && hyper.label !== 'Hiperdoładowanie' ? hyper.label : 'Hiperdoładowanie'

  return (
    <>
      <ActivityPing kind="view_brawler" />
      <Link href="/brawlers" className="mb-3 inline-flex min-h-10 items-center text-sm font-semibold text-primary underline underline-offset-4">← Wróć do zadymiarzy</Link>
      <PageHeader title={b.name} lead="Umiejętności, dodatki i wyposażenie zadymiarza.">
        <FavoriteButton kind="brawler" itemId={String(b.id)} label={b.name} />
      </PageHeader>
      <Card className="overflow-hidden">
        <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="flex min-h-52 items-center justify-center rounded-3xl bg-gradient-to-br from-primary/20 via-secondary to-card p-5">
            {artwork(`brawler:${b.id}`, '🥊', b.name, 'size-44 rounded-[2rem] text-8xl border-0 bg-transparent')}
          </div>
          <div className="py-2">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Zadymiarz · #{b.id}</p>
            <h2 className="mt-2 font-heading text-3xl font-bold">{b.name}</h2>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">Przeglądaj dostępne gadżety, wyposażenie, gwiezdne moce i hiperdoładowanie. Grafiki możesz ustawić w panelu administratora.</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-secondary px-3 py-2">{b.gadgets.length} gadżetów</span>
              <span className="rounded-full bg-secondary px-3 py-2">{(b.gears ?? []).length} elementów wyposażenia</span>
              <span className="rounded-full bg-secondary px-3 py-2">{b.starPowers.length} gwiezdnych mocy</span>
            </div>
          </div>
        </div>
      </Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {abilityGroup('Gadżety', 'gadget', b.gadgets, '🧰', 'Brak dostępnych gadżetów.')}
        {abilityGroup('Wyposażenie', 'gear', b.gears ?? [], '⚙️', 'Brak danych o wyposażeniu.')}
        {abilityGroup('Gwiezdne moce', 'star_power', b.starPowers, '⭐', 'Brak dostępnych gwiezdnych mocy.')}
        <Card className="h-full">
          <div className="mb-3 flex items-center justify-between gap-2"><h2 className="font-heading text-lg font-bold">Hiperdoładowanie</h2><span className="rounded-full bg-fuchsia-500/10 px-2.5 py-1 text-xs font-bold text-fuchsia-300">Hypercharge</span></div>
          <div className="flex items-center gap-3 rounded-2xl border border-fuchsia-500/20 bg-fuchsia-500/5 p-3">
            {artwork(`hypercharge:${b.id}`, '⚡', hyperName, 'size-16')}
            <div><strong className="block text-sm">{hyperName}</strong><p className="mt-1 text-xs text-muted-foreground">Grafikę i nazwę możesz ustawić w panelu administratora → Zadymiarze.</p></div>
          </div>
        </Card>
      </div>
    </>
  )
}
