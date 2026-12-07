import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Card, PageHeader } from '@/components/ui-bits'
import { loadProfile } from '@/lib/server/profiles'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Profil', robots: { index: false } }

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await loadProfile(slug)
  if (!p) {
    if (slug === 'me') {
      return (
        <Card className="mx-auto max-w-lg text-center">
          <h1 className="font-heading text-xl font-semibold">Zaloguj się, aby zobaczyć swój profil</h1>
          <Link href="/sign-in" className="mt-4 inline-flex min-h-12 items-center rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Zaloguj się</Link>
        </Card>
      )
    }
    notFound()
  }
  const seasonProfileTheme=p.loadout?.seasonCosmetics?.find(x=>x.slot==='profile_theme')
  return (
    <>
      <PageHeader title={p.displayName} lead={p.hidden ? 'Ten profil jest prywatny.' : p.bio || undefined}>
        {!p.hidden && <p className="text-sm text-muted-foreground">@{p.username} · w BrawlDaily od {new Date(p.memberSince).toLocaleDateString('pl-PL')}</p>}
        {p.isMe && <Link href="/settings" className="text-sm font-semibold text-primary underline underline-offset-4">Edytuj profil i prywatność</Link>}
      </PageHeader>
      {!p.hidden && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <h2 className="mb-2 font-heading text-lg font-semibold">Konto Brawl Stars</h2>
            {p.stats ? (
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted-foreground">Nick w grze</dt><dd className="font-semibold">{p.stats.name}</dd>
                <dt className="text-muted-foreground">Trofea</dt><dd className="font-semibold tabular-nums">{p.stats.trophies ?? '—'}</dd>
                <dt className="text-muted-foreground">Poziom</dt><dd className="font-semibold tabular-nums">{p.stats.expLevel ?? '—'}</dd>
                <dt className="text-muted-foreground">Klub</dt><dd className="font-semibold">{p.stats.clubName ?? '—'}</dd>
                <dt className="text-muted-foreground">Status</dt><dd className="font-semibold">{p.stats.status === 'verified' ? 'Zweryfikowane' : 'Niepotwierdzone (tag nie dowodzi własności)'}</dd>
              </dl>
            ) : <p className="text-sm text-muted-foreground">Brak połączonego konta albo dane nie są udostępnione.</p>}
          </Card>
          <Card>
            <h2 className="mb-2 font-heading text-lg font-semibold">Aktywność w BrawlDaily</h2>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted-foreground">Zdobyte BC</dt><dd className="font-semibold tabular-nums">{p.earned ?? 'ukryte'}</dd>
              <dt className="text-muted-foreground">Saldo</dt><dd className="font-semibold tabular-nums">{p.balance ?? 'ukryte'}</dd>
              <dt className="text-muted-foreground">Osiągnięcia</dt><dd className="font-semibold tabular-nums">{p.achievements?.count ?? 'ukryte'}</dd>
            </dl>
          </Card>
        </div>
      )}
      {!p.hidden && p.loadout && (
        <Card className="mt-4 overflow-hidden p-0">
          <div className="rounded-2xl p-4" style={seasonProfileTheme?.image_url?{backgroundImage:`linear-gradient(90deg,rgba(0,0,0,.78),rgba(0,0,0,.25)),url("${seasonProfileTheme.image_url}")`,backgroundSize:"cover",backgroundPosition:"center"}:p.loadout.theme?.image_url?{backgroundImage:`linear-gradient(90deg,rgba(0,0,0,.72),rgba(0,0,0,.18)),url("${p.loadout.theme.image_url}")`,backgroundSize:"cover",backgroundPosition:"center"}:undefined}>
          <h2 className={`mb-3 font-heading text-lg font-semibold ${p.loadout.theme?.image_url?"text-white":"text-foreground"}`}>Wyposażenie profilu</h2>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {p.loadout.profileIcon && <span className="rounded-xl bg-secondary px-3 py-2">{p.loadout.profileIcon.image_url?<img src={p.loadout.profileIcon.image_url} alt="" className="mr-2 inline size-6 object-contain"/>:p.loadout.profileIcon.emoji} {p.loadout.profileIcon.name}</span>}
            {p.loadout.theme && <span className={`rounded-xl px-3 py-2 ${p.loadout.theme.image_url?"bg-black/30 text-white":"bg-secondary"}`}>{p.loadout.theme.emoji} Tło: {p.loadout.theme.name}</span>}
            {p.loadout.title && <span className="rounded-xl bg-secondary px-3 py-2">{p.loadout.title.image_url?<img src={p.loadout.title.image_url} alt="" className="mr-2 inline size-6 object-contain"/>:'🏷️'} {p.loadout.title.name}</span>}
            {[...p.loadout.pins, ...p.loadout.sprays].map((item, i) => <span key={i} className="rounded-xl bg-secondary px-3 py-2">{item.image_url?<img src={item.image_url} alt="" className="mr-2 inline size-6 object-contain"/>:item.emoji} {item.name}</span>)}
            {p.loadout.seasonCosmetics?.map((item,i)=><span key={item.slot+i} className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2"><span className="flex size-8 items-center justify-center overflow-hidden rounded-lg bg-secondary">{item.image_url?<img src={item.image_url} alt="" className="size-full object-contain"/>:<span className="text-[9px] font-black uppercase">{item.slot.slice(0,3)}</span>}</span><span><span className="block text-[10px] font-bold uppercase tracking-wider text-violet-300">{item.slot.replace('_',' ')}</span><span className="font-semibold">{item.name}</span></span></span>)}
          </div>
          </div>
        </Card>
      )}
      {!p.isMe && (
        <p className="mt-4 text-sm"><Link href="/reports" className="font-semibold text-primary underline underline-offset-4">Zgłoś ten profil</Link></p>
      )}
    </>
  )
}
