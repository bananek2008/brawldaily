'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Archive,
  Backpack,
  BarChart3,
  CalendarCheck,
  Compass,
  Crown,
  Gamepad2,
  Gift,
  Globe,
  CalendarDays,
  ChartColumn,
  Coins,
  Heart,
  Home,
  Layers,
  Link2,
  Menu,
  Search,
  ShoppingBag,
  Settings,
  Shuffle,
  Sparkles,
  Target,
  Ticket,
  Trophy,
  User,
  Star,
  Zap,
  Shield,
  Wrench,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useSettings } from './settings-provider'
import { BrandMark } from './brand-mark'
import { SeasonThemeSync } from './season-theme-sync'
import { SeasonEndRewards } from './season-end-rewards'
import useSWR from 'swr'
import { fetcher } from './use-api'
import { TesterBanner } from './tester-banner'
import { AccountSwitcher } from './account-switcher'

type Item = { href: string; pl: string; en: string; icon: LucideIcon }
type NavOverride = { pl: string; en: string; icon: string }
const NAV_ICONS: Record<string, LucideIcon> = { Home, Target, Sparkles, Coins, ShoppingBag, Ticket, Backpack, Trophy, Users, User, Link2, ChartColumn, Layers, CalendarDays, Search, Shuffle, Heart, Archive, Settings, Gift, Star, Zap, Shield, Gamepad2, Crown, CalendarCheck, BarChart3, Compass, Globe, Wrench }

const MAIN: Item[] = [
  { href: '/', pl: 'Start', en: 'Home', icon: Home },
  { href: '/missions', pl: 'Misje', en: 'Missions', icon: Target },
  { href: '/achievements', pl: 'Osiągnięcia', en: 'Achievements', icon: Sparkles },
  { href: '/rewards', pl: 'Dropy i Boxy', en: 'Drops & Boxes', icon: Gift },
  { href: '/wallet', pl: 'BrawlCoins', en: 'BrawlCoins', icon: Coins },
  { href: '/market', pl: 'Market', en: 'Market', icon: ShoppingBag },
  { href: '/seasons', pl: 'Karnet sezonowy', en: 'Season Pass', icon: Ticket },
  { href: '/inventory', pl: 'Ekwipunek', en: 'Inventory', icon: Backpack },
  { href: '/rankings', pl: 'Rankingi', en: 'Rankings', icon: Trophy },
  { href: '/friends', pl: 'Znajomi', en: 'Friends', icon: Users },
  { href: '/profile/me', pl: 'Profil', en: 'Profile', icon: User },
  { href: '/connect', pl: 'Połącz konto', en: 'Connect account', icon: Link2 },
  { href: '/analytics', pl: 'Statystyki', en: 'Stats', icon: ChartColumn },
  { href: '/wrapped', pl: 'Wrapped', en: 'Wrapped', icon: Sparkles },
]

const DISCOVER: Item[] = [
  { href: '/brawlers', pl: 'Zadymiarze', en: 'Brawlers', icon: Layers },
  { href: '/clubs', pl: 'Kluby', en: 'Clubs', icon: Users },
  { href: '/maps', pl: 'Mapy', en: 'Maps', icon: CalendarDays },
  { href: '/favorites', pl: 'Ulubione', en: 'Favorites', icon: Heart },
  { href: '/reports', pl: 'Zgłoszenia', en: 'Reports', icon: Archive },
  { href: '/help', pl: 'Pomoc', en: 'Help', icon: Search },
  { href: '/settings', pl: 'Ustawienia', en: 'Settings', icon: Settings },
]

function NavGroup({ title, items, onNavigate, overrides }: { title?: string; items: Item[]; onNavigate?: () => void; overrides: Record<string, NavOverride> }) {
  const pathname = usePathname()
  const { settings } = useSettings()
  return (
    <div className="flex flex-col gap-1">
      {title && <p className="px-3 pt-2 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">{title}</p>}
      {items.map((item) => {
        const { href } = item
        const custom = overrides[href]
        const Icon = NAV_ICONS[custom?.icon ?? ''] ?? item.icon
        const label = settings.lang === 'pl' ? (custom?.pl ?? item.pl) : (custom?.en ?? item.en)
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`group flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[0.95rem] font-semibold transition-colors hover:bg-secondary ${
              active ? 'bd-nav-link bg-secondary text-foreground' : 'bd-nav-link text-foreground/85'
            }`}
          >
            <span className={`bd-nav-icon flex size-9 items-center justify-center rounded-xl transition-all duration-200 ${active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary'}`}>
              <Icon className="size-5" aria-hidden />
            </span>
            {label}
          </Link>
        )
      })}
    </div>
  )
}

function NavContent({ onNavigate, overrides }: { onNavigate?: () => void; overrides: Record<string, NavOverride> }) {
  const { settings } = useSettings()
  const pl = settings.lang === 'pl'
  return (
    <nav aria-label={pl ? 'Główna nawigacja' : 'Main navigation'} className="flex flex-col gap-2">
      <NavGroup items={MAIN} onNavigate={onNavigate} overrides={overrides} />
      <hr className="my-2 border-border" />
      <NavGroup title={pl ? 'Odkrywaj' : 'Discover'} items={DISCOVER} onNavigate={onNavigate} overrides={overrides} />
    </nav>
  )
}

function LogoButton({ isAdmin }: { isAdmin: boolean }) {
  const router = useRouter()
  const clicks = useRef<number[]>([])
  const onClick = (e: React.MouseEvent) => {
    if (!isAdmin) return
    const now = Date.now()
    clicks.current = [...clicks.current.filter((t) => now - t < 2500), now]
    if (clicks.current.length >= 5) {
      clicks.current = []
      e.preventDefault()
      router.push('/admin')
    }
  }
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-2 rounded-xl py-1 pr-2" aria-label="BrawlDaily — strona główna">
      <BrandMark className="size-9" />
      <span className="font-heading text-xl font-semibold tracking-tight">BrawlDaily</span>
    </Link>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { settings } = useSettings()
  const { data: me } = useSWR<any>('/api/me', fetcher)
  const { data: navData } = useSWR<{items:Array<{href:string;pl:string;en:string;icon:string}>}>('/api/nav-config', fetcher)
  const overrides = Object.fromEntries((navData?.items ?? []).map(item => [item.href, {pl:item.pl,en:item.en,icon:item.icon}]))
  const closeRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus()
  }, [])

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'Tab' && drawerRef.current) {
        const f = drawerRef.current.querySelectorAll<HTMLElement>('a[href],button')
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])

  const pl = settings.lang === 'pl'

  return (
    <div className="min-h-dvh">
      <SeasonThemeSync/>
      <SeasonEndRewards/>
      <header className="bd-app-header sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-background/85 px-4 backdrop-blur">
        <div className="lg:hidden"><LogoButton isAdmin={Boolean(me?.isAdmin)} /></div>
        <div className="flex items-center gap-2">
        <AccountSwitcher />
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={pl ? 'Otwórz menu' : 'Open menu'}
          aria-expanded={open}
          className="flex size-11 items-center justify-center rounded-xl border border-border bg-secondary text-foreground transition-colors hover:border-primary/50 hover:bg-secondary/80 lg:hidden"
        >
          <Menu className="size-6" aria-hidden />
        </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={pl ? 'Menu' : 'Menu'}>
          <button type="button" aria-label={pl ? 'Zamknij menu' : 'Close menu'} tabIndex={-1} onClick={close} className="absolute inset-0 bg-black/60" />
          <div ref={drawerRef} className="bd-drawer-panel absolute inset-y-0 right-0 flex w-[min(22rem,92vw)] flex-col overflow-y-auto border-l border-sidebar-border bg-sidebar p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-heading text-lg font-semibold">Menu</span>
              <button ref={closeRef} type="button" onClick={close} aria-label={pl ? 'Zamknij menu' : 'Close menu'} className="flex size-12 items-center justify-center rounded-2xl bg-secondary">
                <X className="size-6" aria-hidden />
              </button>
            </div>
            {me?.isAdmin&&<Link href="/admin" onClick={close} className="mb-3 flex min-h-12 items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-3 font-black text-foreground"><Shield className="size-5 text-primary"/>Panel Administratora</Link>}
            {me?.isTester&&!me?.isAdmin&&<Link href="/tester" onClick={close} className="mb-3 flex min-h-12 items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-3 font-black text-foreground"><Wrench className="size-5 text-primary"/>Panel Testera</Link>}
            <NavContent onNavigate={close} overrides={overrides} />
          </div>
        </div>
      )}

      <div className="bd-app-layout mx-auto flex w-full max-w-[96rem]">
        <aside className="bd-sidebar sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 flex-col overflow-y-auto border-r border-border px-4 py-6 lg:flex">
          <div className="mb-6 px-2">
            <LogoButton isAdmin={Boolean(me?.isAdmin)} />
          </div>
          <NavContent overrides={overrides} />
        </aside>
        <div className="bd-main-column flex min-w-0 flex-1 flex-col">
          <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full flex-col px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <main id="content" className="flex-1">
          {me?.isTester && pathname === '/' && <div className="mb-5"><TesterBanner /></div>}
          {me?.isTester && Date.now() >= new Date('2027-01-01T00:00:00+01:00').getTime() && <div className="mb-5 rounded-2xl border border-accent/50 bg-accent/10 p-3 text-sm font-bold">Konto testowe — tryb archiwalny. Możesz przeglądać zapisane dane, ale funkcje rozgrywki są wyłączone.</div>}
          {me?.mustChangePassword && pathname !== '/settings' && <section className="bd-card mx-auto mt-10 max-w-lg rounded-3xl border p-6 text-center"><h1 className="font-heading text-2xl font-black">Zmień hasło tymczasowe</h1><p className="mt-2 text-sm text-muted-foreground">Zanim zaczniesz korzystać z konta testowego, ustaw własne hasło w ustawieniach.</p><Link href="/settings" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground">Przejdź do ustawień</Link></section>}
          {Date.now() < new Date('2027-01-01T00:00:00+01:00').getTime() && !me?.authenticated && pathname !== '/sign-in' && pathname !== '/admin/login' ? (
            <section className="bd-card mx-auto mt-10 max-w-lg rounded-3xl border p-6 text-center">
              <h1 className="font-heading text-2xl font-black">Dostęp przed premierą</h1>
              <p className="mt-2 text-sm text-muted-foreground">BrawlDaily jest obecnie dostępne wyłącznie dla administratora i zaproszonych testerów. Zaloguj się przypisanym kontem.</p>
              <Link href="/sign-in" className="mt-5 inline-flex min-h-12 items-center rounded-2xl bg-primary px-6 font-bold text-primary-foreground">Przejdź do logowania</Link>
            </section>
          ) : pathname === '/sign-up' && Date.now() < new Date('2027-01-01T00:00:00+01:00').getTime() ? (
            <section className="bd-card rounded-3xl border p-6 text-center"><h1 className="font-heading text-xl font-black">Rejestracja przed premierą jest zamknięta</h1><p className="mt-2 text-sm text-muted-foreground">Konta testowe są tworzone przez administratora.</p><Link href="/sign-in" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground">Zaloguj się</Link></section>
          ) : children}
        </main>
        <footer className="mt-12 flex flex-col gap-2 border-t border-border pt-6 text-sm leading-relaxed text-muted-foreground">
          <p className="flex gap-4">
            <Link className="underline underline-offset-4" href="/legal/privacy">Prywatność</Link>
            <Link className="underline underline-offset-4" href="/legal/terms">Regulamin</Link>
            <Link className="underline underline-offset-4" href="/faq">FAQ</Link>
          </p>
        </footer>
          </div>
        </div>
      </div>
    </div>
  )
}
