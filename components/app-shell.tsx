'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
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
  type LucideIcon,
} from 'lucide-react'
import { useSettings } from './settings-provider'
import { SeasonThemeSync } from './season-theme-sync'
import { SeasonEndRewards } from './season-end-rewards'
import useSWR from 'swr'
import { fetcher } from './use-api'
import { AccountSwitcher } from './account-switcher'

type Item = { href: string; pl: string; en: string; icon: LucideIcon }
type NavOverride = { pl: string; en: string; icon: string; imageDataUrl?: string | null; visible?: boolean }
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
        const label = custom?.en ?? item.en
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
  const pl = false
  return (
    <nav aria-label={pl ? 'Główna nawigacja' : 'Main navigation'} className="flex flex-col gap-2">
      <NavGroup items={MAIN} onNavigate={onNavigate} overrides={overrides} />
      <hr className="my-2 border-border" />
      <NavGroup title={pl ? 'Odkrywaj' : 'Discover'} items={DISCOVER} onNavigate={onNavigate} overrides={overrides} />
    </nav>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { settings } = useSettings()
  const { data: me, mutate: refreshMe } = useSWR<any>('/api/me', fetcher, { revalidateOnFocus: true, revalidateOnReconnect: true, dedupingInterval: 1000 })
  const { data: pageEditorData } = useSWR<{ elements: Record<string, any> }>('/api/page-editor/home', fetcher)
  const { data: navData } = useSWR<{ items: Array<{ href: string; pl: string; en: string; icon: string; imageDataUrl: string | null; visible: boolean }> }>(open ? '/api/nav-config' : null, fetcher)
  const closeRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus()
  }, [])


  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    const applyConfig = () => {
      for (const [id, config] of Object.entries(pageEditorData?.elements ?? {})) {
        const node = Array.from(document.querySelectorAll<HTMLElement>('[data-editor-id]')).find(el => el.dataset.editorId === id)
        if (!node) continue
        if (typeof config.hidden === 'boolean') node.hidden = config.hidden
        if (config.text != null && node.dataset.editorText === 'true') node.textContent = String(config.text)
        if (config.style && typeof config.style === 'object') for (const [key,value] of Object.entries(config.style)) {
          if (typeof value === 'string' && ['color','backgroundColor','backgroundImage','fontSize','fontStyle','textAlign','textDecoration','textTransform','position','top','right','bottom','left','zIndex','flex','alignSelf','justifyContent','gap','fontFamily','fontWeight','textShadow','width','height','maxWidth','maxHeight','borderRadius','border','padding','margin','opacity','objectFit','objectPosition','letterSpacing','lineHeight','boxShadow','transform','overflow','display'].includes(key)) (node.style as any)[key] = value
        }
        const image = node instanceof HTMLImageElement ? node : node.querySelector('img')
        if (config.image && image instanceof HTMLImageElement && config.image.startsWith('data:image/')) image.src = config.image
        if (config.href) { const link = node instanceof HTMLAnchorElement ? node : node.closest('a'); if (link) link.href = config.href }
      }
    }
    applyConfig()
    const observer = new MutationObserver(applyConfig)
    observer.observe(document.body,{childList:true,subtree:true})
    return () => observer.disconnect()
  },[pageEditorData,open])
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('bd-editor') !== '1') return
    document.body.classList.add('bd-visual-editor-mode')
    const onClick = (event:MouseEvent) => {
      const node = (event.target as HTMLElement|null)?.closest<HTMLElement>('[data-editor-id]')
      if (!node) return
      if (!node.dataset.editorAction) { event.preventDefault(); event.stopPropagation() }
      const image = node instanceof HTMLImageElement ? node : node.querySelector('img')
      const keys = ['color','backgroundColor','backgroundImage','fontSize','fontStyle','textAlign','textDecoration','textTransform','position','top','right','bottom','left','zIndex','flex','alignSelf','justifyContent','gap','fontFamily','fontWeight','textShadow','width','height','maxWidth','maxHeight','borderRadius','border','padding','margin','opacity','objectFit','objectPosition','letterSpacing','lineHeight','boxShadow','transform','overflow','display']
      window.parent.postMessage({type:'bd-editor-select',id:node.dataset.editorId,tag:node.closest('a')?'a':node.tagName.toLowerCase(),text:node.dataset.editorText==='true'?node.textContent:'',href:node instanceof HTMLAnchorElement?node.getAttribute('href'):node.closest('a')?.getAttribute('href')??'',image:image instanceof HTMLImageElement?image.getAttribute('src'):'',hidden:node.hidden,style:Object.fromEntries(keys.map(key=>[key,(node.style as any)[key]||'']))},'*')
    }
    const onMessage = (event:MessageEvent) => {
      if (event.source !== window.parent || !event.data || typeof event.data !== 'object') return
      if (event.data.type==='bd-editor-command') {
        if (event.data.action==='open-menu') setOpen(true)
        if (event.data.action==='close-menu') setOpen(false)
      }
      if (event.data.type==='bd-editor-preview' && typeof event.data.id==='string') {
        const node=Array.from(document.querySelectorAll<HTMLElement>('[data-editor-id]')).find(el=>el.dataset.editorId===event.data.id)
        if (!node) return
        const c=event.data.config??{}
        if (c.text!=null && node.dataset.editorText==='true') node.textContent=String(c.text)
        if (typeof c.hidden==='boolean') node.hidden=c.hidden
        if (c.style) for (const [key,value] of Object.entries(c.style)) if (typeof value==='string') (node.style as any)[key]=value
        const image=node instanceof HTMLImageElement?node:node.querySelector('img')
        if (c.image && image instanceof HTMLImageElement) image.src=c.image
        if (c.href && node instanceof HTMLAnchorElement) node.href=c.href
      }
    }
    document.addEventListener('click',onClick,true); window.addEventListener('message',onMessage)
    return () => { document.body.classList.remove('bd-visual-editor-mode'); document.removeEventListener('click',onClick,true); window.removeEventListener('message',onMessage) }
  },[])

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
      <header data-editor-id="menu.header" className="bd-app-header sticky top-0 z-20 flex h-16 items-center justify-end gap-2 border-b border-border bg-background/85 px-4 backdrop-blur">
        
        <div className="flex items-center gap-2">
        <AccountSwitcher isAuthenticated={Boolean(me?.authenticated)} />
        <button
          ref={triggerRef}
          type="button"
          onClick={() => { setOpen(true); void refreshMe() }}
          aria-label={pl ? 'Otwórz menu' : 'Open menu'}
          aria-expanded={open}
          data-editor-id="menu.trigger" data-editor-action="open-menu" className="bd-menu-trigger-button"
        >
          <Image src="/menu/menu-trigger.webp" alt="" width={100} height={108} priority className="bd-menu-trigger-image" />
        </button>
        </div>
      </header>

      {open && (
        <div data-editor-id="menu.overlay" className="bd-drawer-overlay fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={pl ? 'Wybór zakładek' : 'Choose a section'}>
          <button type="button" aria-label={pl ? 'Zamknij menu' : 'Close menu'} tabIndex={-1} onClick={close} data-editor-id="menu.backdrop" className="bd-drawer-backdrop absolute inset-0" />
          <div data-editor-id="menu.panel" ref={drawerRef} className="bd-drawer-panel absolute inset-y-0 right-0" aria-label={pl ? 'Wybór zakładek' : 'Choose a section'}>
            <Image data-editor-id="menu.frame" src="/menu/menu-frame.webp" alt="" fill priority sizes="(max-width: 640px) 58vw, 460px" className="bd-drawer-frame" />
            <button ref={closeRef} type="button" onClick={close} aria-label={pl ? 'Zamknij menu' : 'Close menu'} data-editor-id="menu.close" data-editor-action="close-menu" className="bd-drawer-close">
              <Image src="/menu/menu-close.webp" alt="" width={40} height={43} priority />
            </button>
            <nav data-editor-id="menu.items" className="bd-drawer-items" aria-label={pl ? 'Dostępne zakładki' : 'Available sections'}>
              {me?.isAdmin && (
                <Link href="/admin" onClick={close} aria-label={pl ? 'Panel administratora' : 'Administrator panel'} data-editor-id="menu.admin" className="bd-drawer-item">
                  <Image src="/menu/menu-admin-button.webp" alt={pl ? 'Panel administratora' : 'Administrator panel'} width={420} height={102} priority />
                </Link>
              )}
              {[...MAIN, ...DISCOVER].map((item) => {
                const custom = navData?.items.find((entry) => entry.href === item.href)
                if (custom?.visible === false) return null
                const Icon = NAV_ICONS[custom?.icon ?? ''] ?? item.icon
                const label = pl ? (custom?.pl ?? item.pl) : (custom?.en ?? item.en)
                const imageSrc = custom?.imageDataUrl || (item.href === '/' ? '/menu/menu-admin.webp' : null)
                return (
                  <Link key={item.href} href={item.href} onClick={close} aria-label={label} data-editor-id={`menu.nav:${item.href}`} className={imageSrc ? 'bd-drawer-item' : 'bd-drawer-item bd-drawer-item--fallback'}>
                    {imageSrc ? (
                      imageSrc.startsWith('data:') ? <img src={imageSrc} alt={label} /> : <Image src={imageSrc} alt={label} width={420} height={102} />
                    ) : (
                      <>
                        <span className="bd-drawer-fallback-icon"><Icon className="size-5" aria-hidden /></span>
                        <span data-editor-id={`menu.label:${item.href}`} data-editor-text="true" className="bd-drawer-fallback-label">{label}</span>
                      </>
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>
        </div>
      )}

      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-2xl flex-col px-4 py-4 sm:px-5">
        <main id="content" className="flex-1">
          {me?.isTester && Date.now() >= new Date('2027-01-01T00:00:00+01:00').getTime() && <div className="mb-5 rounded-2xl border border-accent/50 bg-accent/10 p-3 text-sm font-bold">Konto testowe — tryb archiwalny. Możesz przeglądać zapisane dane, ale funkcje rozgrywki są wyłączone.</div>}
          {me?.mustChangePassword && pathname !== '/settings' && <section className="bd-card mx-auto mt-10 max-w-lg rounded-3xl border p-6 text-center"><h1 className="font-heading text-2xl font-black">Zmień hasło tymczasowe</h1><p className="mt-2 text-sm text-muted-foreground">Zanim zaczniesz korzystać z konta testowego, ustaw własne hasło w ustawieniach.</p><Link href="/settings" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground">Przejdź do ustawień</Link></section>}
          {children}
        </main>
        
      </div>
    </div>
  )
}
