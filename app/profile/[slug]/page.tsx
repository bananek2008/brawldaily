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
        <Card className="mx-auto max-w-lg text-center bd-profile-card">
          <h1 className="font-heading text-xl font-semibold">Zaloguj się, aby zobaczyć swój profil</h1>
          <p className="mt-2 text-sm text-muted-foreground">Po zalogowaniu zobaczysz swoje statystyki, wyposażenie i aktywność.</p>
          <Link href="/sign-in?next=/profile/me" className="mt-4 inline-flex min-h-12 items-center justify-center rounded-2xl bg-primary px-5 font-black text-primary-foreground">Zaloguj się</Link>
        </Card>
      )
    }
    notFound()
  }

  const seasonProfileTheme = p.loadout?.seasonCosmetics?.find((item) => item.slot === 'profile_theme')
  const initials = (p.displayName || p.username || 'B').trim().slice(0, 1).toUpperCase()

  return (
    <div className="bd-profile-page">
      <PageHeader title="Profil gracza" lead="Twoje konto, statystyki i kolekcja w BrawlDaily." />
      <section className="bd-profile-hero">
        <div className="bd-profile-avatar" aria-hidden>{initials}</div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase tracking-[.18em] text-white/85">Profil BrawlDaily</p>
          <h1 className="mt-1 break-words font-heading text-2xl font-black tracking-tight text-white sm:text-3xl">{p.displayName}</h1>
          {!p.hidden && <p className="mt-1 text-sm font-semibold text-white/85">@{p.username} · od {new Date(p.memberSince).toLocaleDateString('pl-PL')}</p>}
        </div>
        {p.isMe && <Link href="/settings" className="hidden min-h-11 shrink-0 items-center rounded-xl border border-primary/50 bg-primary/15 px-3 text-sm font-black text-white transition hover:bg-primary/25 sm:inline-flex">Edytuj profil</Link>}
      </section>

      {p.hidden ? (
        <Card className="bd-profile-card text-center">
          <h2 className="font-heading text-lg font-black">Profil prywatny</h2>
          <p className="mt-2 text-sm text-muted-foreground">Właściciel tego profilu ograniczył widoczność swoich danych.</p>
        </Card>
      ) : (
        <>
          {p.bio && <Card className="bd-profile-card"><p className="text-sm leading-relaxed text-foreground">{p.bio}</p></Card>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="bd-profile-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-black">Konto Brawl Stars</h2>
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-primary">Gra</span>
              </div>
              {p.stats ? (
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div className="bd-profile-stat"><dt className="text-xs text-muted-foreground">Nick w grze</dt><dd className="mt-1 break-words font-black">{p.stats.name}</dd></div>
                  <div className="bd-profile-stat"><dt className="text-xs text-muted-foreground">Trofea</dt><dd className="mt-1 font-black tabular-nums">{p.stats.trophies ?? '—'}</dd></div>
                  <div className="bd-profile-stat"><dt className="text-xs text-muted-foreground">Poziom</dt><dd className="mt-1 font-black tabular-nums">{p.stats.expLevel ?? '—'}</dd></div>
                  <div className="bd-profile-stat"><dt className="text-xs text-muted-foreground">Klub</dt><dd className="mt-1 break-words font-black">{p.stats.clubName ?? '—'}</dd></div>
                  <div className="bd-profile-stat col-span-2"><dt className="text-xs text-muted-foreground">Status konta</dt><dd className="mt-1 font-bold">{p.stats.status === 'verified' ? 'Zweryfikowane' : 'Niepotwierdzone (tag nie dowodzi własności)'}</dd></div>
                </dl>
              ) : <p className="text-sm text-muted-foreground">Brak połączonego konta albo dane nie są udostępnione.</p>}
            </Card>
            <Card className="bd-profile-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-black">Aktywność w BrawlDaily</h2>
                <span className="rounded-full border border-accent/35 bg-accent/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-accent">Postępy</span>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div className="bd-profile-stat"><dt className="text-xs text-muted-foreground">Zdobyte BC</dt><dd className="mt-1 font-black tabular-nums">{p.earned ?? 'ukryte'}</dd></div>
                <div className="bd-profile-stat"><dt className="text-xs text-muted-foreground">Saldo</dt><dd className="mt-1 font-black tabular-nums">{p.balance ?? 'ukryte'}</dd></div>
                <div className="bd-profile-stat col-span-2"><dt className="text-xs text-muted-foreground">Osiągnięcia</dt><dd className="mt-1 font-black tabular-nums">{p.achievements?.count ?? 'ukryte'}</dd></div>
              </dl>
            </Card>
          </div>

          {p.loadout && (
            <Card className="bd-profile-card overflow-hidden p-0">
              <div className="p-4 sm:p-5" style={seasonProfileTheme?.image_url ? { backgroundImage: `linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.38)),url("${seasonProfileTheme.image_url}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : p.loadout.theme?.image_url ? { backgroundImage: `linear-gradient(90deg,rgba(0,0,0,.78),rgba(0,0,0,.3)),url("${p.loadout.theme.image_url}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className={`font-heading text-lg font-black ${seasonProfileTheme?.image_url || p.loadout.theme?.image_url ? 'text-white' : 'text-foreground'}`}>Wyposażenie profilu</h2>
                  <span className="rounded-full border border-white/25 bg-black/30 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white">Kolekcja</span>
                </div>
                <div className="flex flex-wrap gap-2 text-sm">
                  {p.loadout.profileIcon && <span className="bd-profile-chip">{p.loadout.profileIcon.image_url ? <img src={p.loadout.profileIcon.image_url} alt="" className="size-7 object-contain" /> : p.loadout.profileIcon.emoji} {p.loadout.profileIcon.name}</span>}
                  {p.loadout.theme && <span className="bd-profile-chip">{p.loadout.theme.emoji} Tło: {p.loadout.theme.name}</span>}
                  {p.loadout.title && <span className="bd-profile-chip">{p.loadout.title.image_url ? <img src={p.loadout.title.image_url} alt="" className="size-7 object-contain" /> : '🏷️'} {p.loadout.title.name}</span>}
                  {[...p.loadout.pins, ...p.loadout.sprays].map((item, index) => <span key={index} className="bd-profile-chip">{item.image_url ? <img src={item.image_url} alt="" className="size-7 object-contain" /> : item.emoji} {item.name}</span>)}
                  {p.loadout.seasonCosmetics?.map((item, index) => <span key={item.slot + index} className="bd-profile-chip"><span className="flex size-7 items-center justify-center overflow-hidden rounded-lg bg-secondary">{item.image_url ? <img src={item.image_url} alt="" className="size-full object-contain" /> : item.slot.slice(0, 3).toUpperCase()}</span><span className="min-w-0"><span className="block text-[9px] font-black uppercase tracking-wider text-white/85">{item.slot.replace('_', ' ')}</span><span>{item.name}</span></span></span>)}
                </div>
              </div>
            </Card>
          )}
        </>
      )}
      {p.isMe && <Link href="/settings" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 px-5 text-sm font-black text-primary hover:bg-primary/20 sm:hidden">Edytuj profil i prywatność</Link>}
      {!p.isMe && !p.hidden && <p className="text-sm"><Link href="/reports" className="font-semibold text-primary underline underline-offset-4">Zgłoś ten profil</Link></p>}
    </div>
  )
}
