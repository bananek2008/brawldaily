import { ApiDown } from '@/components/api-down'
import { FavoriteButton } from '@/components/favorite-button'
import { Card, PageHeader } from '@/components/ui-bits'
import { TAG_RE, bsFetch, normalizeTag } from '@/lib/brawlstars'

export const metadata = { title: 'Kluby' }

export default async function Page({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const raw = (await searchParams).tag
  const tag = raw ? normalizeTag(raw) : ''
  const valid = TAG_RE.test(tag)
  const res = tag && valid ? await bsFetch<any>(`/clubs/%23${tag}`, 60) : null
  return (
    <>
      <PageHeader title="Kluby" lead="Wyszukaj klub po tagu." />
      <form className="mb-6 flex flex-col gap-3 sm:flex-row" role="search">
        <label className="flex-1"><span className="sr-only">Tag klubu</span><input name="tag" defaultValue={raw ?? ''} placeholder="#TAG klubu" autoCapitalize="characters" className="h-12 w-full rounded-2xl border border-input bg-card px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>
        <button className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Szukaj</button>
      </form>
      {raw && !valid && <p role="alert" className="text-sm text-destructive">Nieprawidłowy tag. Dozwolone znaki: 0289PYLQGRJCUV.</p>}
      {res && !res.ok && (res.status === 404 ? <p className="text-sm">Nie znaleziono klubu o tym tagu.</p> : <ApiDown what="danych klubu" />)}
      {res?.ok && (
        <Card className="flex flex-col gap-3">
          <h2 className="font-heading text-2xl font-semibold">{res.data.name}</h2>
          {res.data.description && <p className="text-sm text-muted-foreground">{res.data.description}</p>}
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <div><dt className="text-muted-foreground">Trofea</dt><dd className="font-bold tabular-nums">{res.data.trophies}</dd></div>
            <div><dt className="text-muted-foreground">Wymagane</dt><dd className="font-bold tabular-nums">{res.data.requiredTrophies}</dd></div>
            <div><dt className="text-muted-foreground">Członkowie</dt><dd className="font-bold tabular-nums">{res.data.members?.length ?? 0}/30</dd></div>
            <div><dt className="text-muted-foreground">Typ</dt><dd className="font-bold">{res.data.type}</dd></div>
          </dl>
          <div><FavoriteButton kind="club" itemId={tag} label={res.data.name} /></div>
        </Card>
      )}
    </>
  )
}
