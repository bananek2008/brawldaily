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
        <Card className="mt-4">
          <h2 className="mb-3 font-heading text-lg font-semibold">Wyposażenie profilu</h2>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {p.loadout.profileIcon && <span className="rounded-xl bg-secondary px-3 py-2">{p.loadout.profileIcon.emoji} {p.loadout.profileIcon.name}</span>}
            {p.loadout.frame && <span className="rounded-xl border border-primary/40 px-3 py-2">{p.loadout.frame.emoji} {p.loadout.frame.name}</span>}
            {p.loadout.theme && <span className="rounded-xl bg-secondary px-3 py-2">{p.loadout.theme.emoji} {p.loadout.theme.name}</span>}
            {p.loadout.effect && <span className="rounded-xl bg-secondary px-3 py-2">{p.loadout.effect.emoji} {p.loadout.effect.name}</span>}
            {p.loadout.badges.map((item,i)=><span key={'badge-'+i} className="rounded-xl bg-secondary px-3 py-2">{item.emoji} {item.name}</span>)}\n            {p.loadout.collectibles.map((item,i)=><span key={'collectible-'+i} className="rounded-xl border border-primary/30 px-3 py-2">{item.emoji} {item.name}</span>)}
            {p.loadout.title && <span className="rounded-xl bg-secondary px-3 py-2">🏷️ {p.loadout.title.name}</span>}
            {[...p.loadout.pins, ...p.loadout.sprays].map((item, i) => <span key={i} className="rounded-xl bg-secondary px-3 py-2">{item.emoji} {item.name}</span>)}
          </div>
        </Card>
      )}
      {!p.isMe && (
        <p className="mt-4 text-sm"><Link href="/reports" className="font-semibold text-primary underline underline-offset-4">Zgłoś ten profil</Link></p>
      )}
    </>
  )
}
