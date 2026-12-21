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
import { TesterScreenLock, type LockConfig } from './tester-screen-lock'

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

export function AppShell({ children, isTester: serverIsTester, isAdmin: serverIsAdmin, initialScreenLock }: { children: React.ReactNode; isTester: boolean; isAdmin: boolean; initialScreenLock: LockConfig | null }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { settings } = useSettings()
  const { data: me, mutate: refreshMe } = useSWR<any>('/api/me', fetcher, { revalidateOnFocus: true, revalidateOnReconnect: true, dedupingInterval: 1000 })
  const { data: pageEditorData } = useSWR<{ elements: Record<string, any> }>(pathname === '/' ? '/api/page-editor/home' : null, fetcher)
  const { data: siteBuilderData } = useSWR<{ document: { elements: Record<string, any> } }>(pathname ? '/api/site-builder?path=' + encodeURIComponent(pathname) : null, fetcher)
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
    const assignEditorIds = () => {
      const body = document.body
      const walk = (node: HTMLElement) => {
        if (node.dataset.bdEditorUi === 'true') return
        if (!node.dataset.editorId) {
          const parts: number[] = []
          let current: HTMLElement | null = node
          while (current && current !== body) {
            const parent: HTMLElement | null = current.parentElement
            if (!parent) break
            parts.push(Array.prototype.indexOf.call(parent.children, current))
            current = parent
          }
          node.dataset.editorId = 'dom:' + parts.reverse().join('.')
        }
        Array.from(node.children).forEach(child => { if (child instanceof HTMLElement) walk(child) })
      }
      Array.from(body.children).forEach(child => { if (child instanceof HTMLElement) walk(child) })
    }
    const isProtectedNavigationNode = (node: HTMLElement, id: string) =>
      id.startsWith('menu.') || !!node.closest('header, nav, [data-bd-protected-nav]')

    const applyConfig = () => {
      assignEditorIds()
      for (const [id, config] of Object.entries(pageEditorData?.elements ?? {})) {
        const node = Array.from(document.querySelectorAll<HTMLElement>('[data-editor-id]')).find(el => el.dataset.editorId === id)
        if (!node || isProtectedNavigationNode(node, id)) continue
        if (config.action && config.targetId) {
          node.dataset.siteBuilderAction = config.action
          node.dataset.siteBuilderTarget = config.targetId
          node.dataset.siteBuilderOpenAnimation = config.openAnimation || 'fade'
          node.dataset.siteBuilderClickAnimation = config.clickAnimation || 'press'
        } else {
          delete node.dataset.siteBuilderAction
          delete node.dataset.siteBuilderTarget
        }
        if (config.countdown === true) node.dataset.editorCountdown = 'true'
        else if (config.countdown === false && node.dataset.builderCreated === 'true') delete node.dataset.editorCountdown
        if (typeof config.countdownEnd === 'string') node.dataset.editorCountdownEnd = config.countdownEnd
        if (typeof config.hidden === 'boolean') node.hidden = config.hidden
        if (config.text != null && node.children.length === 0) node.textContent = String(config.text)
        if (config.style && typeof config.style === 'object') for (const [key,value] of Object.entries(config.style)) {
          if (typeof value === 'string' && ['color','backgroundColor','backgroundImage','fontSize','fontStyle','textAlign','textDecoration','textTransform','position','top','right','bottom','left','zIndex','flex','alignSelf','justifyContent','gap','fontFamily','fontWeight','textShadow','width','height','maxWidth','maxHeight','borderRadius','border','borderColor','borderWidth','borderStyle','padding','margin','opacity','objectFit','objectPosition','backgroundSize','backgroundRepeat','letterSpacing','lineHeight','boxShadow','transform','translate','rotate','scale','overflow','display','minWidth','minHeight','cursor','boxSizing'].includes(key)) { if(key==='color'){node.style.setProperty('color',value,'important')}else (node.style as any)[key] = value }
        }
        const image = node instanceof HTMLImageElement ? node : node.querySelector('img')
        if (typeof config.image === 'string' && config.image.startsWith('data:image/')) { if (image instanceof HTMLImageElement) { image.src = config.image; image.style.objectFit = config.style?.objectFit || 'contain'; image.style.objectPosition = config.style?.objectPosition || 'center'; } else { node.style.backgroundImage = 'url("' + config.image + '")'; node.style.backgroundSize = config.style?.backgroundSize || (config.style?.objectFit === 'contain' ? 'contain' : config.style?.objectFit === 'fill' ? '100% 100%' : 'cover'); node.style.backgroundPosition = config.style?.objectPosition || 'center'; node.style.backgroundRepeat = config.style?.backgroundRepeat || 'no-repeat'; node.style.overflow = config.style?.borderRadius ? 'hidden' : node.style.overflow; } }
        if (typeof config.href === 'string') { const link = node instanceof HTMLAnchorElement ? node : node.closest('a'); if (link) link.href = config.href; else if (node instanceof HTMLImageElement) { node.style.cursor = 'pointer'; node.onclick = () => { window.location.href = config.href } } }
      }
      for (const [id, config] of Object.entries(siteBuilderData?.document?.elements ?? {})) {
        let node = document.querySelector<HTMLElement>('[data-editor-id="' + CSS.escape(id) + '"]')
        if (node && isProtectedNavigationNode(node, id)) {
          // Navigation and account controls must never be hidden or removed by page-builder data.
          node.hidden = false
          node.removeAttribute('hidden')
          continue
        }
        if (config.deleted) { node?.remove(); continue }
        if (!node && config.created) {
          const created = config.created
          node = document.createElement(created.type === 'button' ? 'a' : created.type === 'image' ? 'img' : 'div')
          node.dataset.editorId = id
          node.dataset.builderCreated = 'true'
          node.style.cssText = 'position:absolute;left:' + created.x + 'px;top:' + created.y + 'px;width:' + created.width + 'px;height:' + created.height + 'px;box-sizing:border-box;z-index:10;'
          if (created.type === 'text') { node.textContent = created.text; node.style.cssText += 'font-size:20px;color:white' }
          if (created.type === 'button') { node.textContent = created.text || 'Przycisk'; node.setAttribute('href', created.href || '#'); node.style.cssText += 'display:flex;align-items:center;justify-content:center;border-radius:12px;background:#7c3aed;color:white;font-weight:700;text-decoration:none;padding:12px' }
          if (created.type === 'panel') { node.textContent = created.text || 'Nowy panel'; node.style.cssText += 'border:1px solid #ffffff35;border-radius:18px;background:#171421;padding:16px;color:white' }
          if (created.type === 'shape') node.style.cssText += 'border-radius:16px;background:#7c3aed'
          if (created.type === 'image') { node.setAttribute('alt', created.text || 'Nowa grafika'); node.style.objectFit = 'contain'; if (created.image) node.setAttribute('src', created.image) }
          const root = (created.parentId ? document.querySelector<HTMLElement>('[data-editor-id="' + CSS.escape(created.parentId) + '"]') : null) || document.querySelector<HTMLElement>('#content main') || document.querySelector<HTMLElement>('main') || document.body
          if (getComputedStyle(root).position === 'static') root.style.position = 'relative'
          root.appendChild(node)
        }
        if (!node) continue
        if (config.countdown === true) node.dataset.editorCountdown = 'true'
        else if (config.countdown === false && node.dataset.builderCreated === 'true') delete node.dataset.editorCountdown
        if (typeof config.countdownEnd === 'string') node.dataset.editorCountdownEnd = config.countdownEnd
        if (typeof config.hidden === 'boolean') node.hidden = config.hidden
        if (config.text != null && node.tagName !== 'IMG') {
          const value = String(config.text)
          const textNodes = Array.from(node.childNodes).filter(child => child.nodeType === Node.TEXT_NODE)
          if (textNodes.length) {
            if (textNodes.map(child => child.textContent || '').join('') !== value) {
              textNodes[0].textContent = value
              textNodes.slice(1).forEach(child => { child.textContent = '' })
            }
          } else if (node.children.length === 0 && node.textContent !== value) node.textContent = value
        }
        if (config.style && typeof config.style === 'object') for (const [key,value] of Object.entries(config.style)) {
          if (typeof value === 'string' && ['color','backgroundColor','fontSize','fontStyle','textAlign','textDecoration','textTransform','position','top','right','bottom','left','zIndex','fontFamily','fontWeight','textShadow','width','height','maxWidth','maxHeight','borderRadius','border','borderColor','borderWidth','borderStyle','padding','margin','opacity','objectFit','objectPosition','backgroundSize','backgroundRepeat','letterSpacing','lineHeight','boxShadow','transform','translate','rotate','scale','overflow','display','minWidth','minHeight','cursor','boxSizing'].includes(key)) { if(key==='color'){node.style.setProperty('color',value,'important')}else (node.style as any)[key] = value }
        }
        if ((config.style?.width || config.style?.height) && node.children.length === 1 && node.firstElementChild instanceof HTMLImageElement) { const image=node.firstElementChild; image.style.setProperty('width','100%','important'); image.style.setProperty('height','100%','important'); image.style.setProperty('max-width','none','important'); image.style.setProperty('max-height','none','important'); image.style.setProperty('object-fit',config.style?.objectFit||'contain','important') }
        if (typeof config.image === 'string' && config.image.startsWith('data:image/')) {
          if (node.tagName === 'IMG') (node as HTMLImageElement).src = config.image
          else { const img = node.querySelector('img'); if (img) img.src = config.image; else node.style.backgroundImage = 'url("' + config.image + '")' }
        }
        if (typeof config.href === 'string') { const link = node.tagName === 'A' ? node as HTMLAnchorElement : node.closest('a'); if (link) link.href = config.href }
        if (node.tagName === 'A' && config.created?.href) (node as HTMLAnchorElement).href = config.created.href
      }
    }
    const runSiteBuilderAction = (trigger:HTMLElement) => {
      const action=trigger.dataset.siteBuilderAction
      const targetId=trigger.dataset.siteBuilderTarget
      if(!action||!targetId)return
      const target=Array.from(document.querySelectorAll<HTMLElement>('[data-editor-id]')).find(node=>node.dataset.editorId===targetId)
      if(!target)return
      if(action==='open')target.hidden=false
      else if(action==='close')target.hidden=true
      else if(action==='toggle')target.hidden=!target.hidden
      if(!target.hidden){
        const animation=trigger.dataset.siteBuilderOpenAnimation||'fade'
        const frames:Keyframe[] = animation==='slide-up'?[{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}]:animation==='zoom'?[{opacity:0,transform:'scale(.94)'},{opacity:1,transform:'scale(1)'}]:animation==='fade'?[{opacity:0},{opacity:1}]:[]
        if(frames.length)target.animate(frames,{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'})
      }
      const clickAnimation=trigger.dataset.siteBuilderClickAnimation||'press'
      const clickFrames:Keyframe[] = clickAnimation==='pulse'?[{transform:'scale(1)'},{transform:'scale(1.05)'},{transform:'scale(1)'}]:clickAnimation==='press'?[{transform:'scale(1)'},{transform:'scale(.96)'},{transform:'scale(1)'}]:[]
      if(clickFrames.length)trigger.animate(clickFrames,{duration:170,easing:'ease-out'})
    }
    const onSiteBuilderClick=(event:MouseEvent)=>{
      const target=event.target as HTMLElement|null
      const trigger=target?.closest<HTMLElement>('[data-site-builder-action]')
      if(!trigger)return
      const forced=trigger.dataset.bdEditorRunAction==='true'
      if(document.body.classList.contains('bd-visual-editor-mode')&&!forced)return
      if(forced)delete trigger.dataset.bdEditorRunAction
      event.preventDefault();event.stopPropagation()
      runSiteBuilderAction(trigger)
    }
    applyConfig()
    document.addEventListener('click',onSiteBuilderClick,true)
    const observer = new MutationObserver(applyConfig)
    observer.observe(document.body,{childList:true,subtree:true})
    return () => {observer.disconnect();document.removeEventListener('click',onSiteBuilderClick,true)}
  },[pageEditorData,siteBuilderData,open])
  useEffect(() => {
    const updateCreatedCountdowns = () => {
      document.querySelectorAll<HTMLElement>('[data-builder-created="true"][data-editor-countdown="true"]').forEach((node) => {
        const end = Date.parse(node.dataset.editorCountdownEnd || '')
        if (!Number.isFinite(end)) return
        const total = Math.max(0, end - Date.now())
        const days = Math.floor(total / 86400000)
        const hours = String(Math.floor(total / 3600000) % 24).padStart(2, '0')
        const minutes = String(Math.floor(total / 60000) % 60).padStart(2, '0')
        const seconds = String(Math.floor(total / 1000) % 60).padStart(2, '0')
        node.textContent = days > 0 ? days + ' dni · ' + hours + ':' + minutes + ':' + seconds : hours + ':' + minutes + ':' + seconds
      })
    }
    updateCreatedCountdowns()
    const timer = window.setInterval(updateCreatedCountdowns, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('bd-editor') !== '1') return
    document.body.classList.add('bd-visual-editor-mode')
    window.parent.postMessage({type:'bd-editor-route',path:window.location.pathname},'*')
    const body=document.body
    let selectedNode:HTMLElement|null=null
    let selectionBox:HTMLDivElement|null=null
    let activeDrag:{mode:string;startX:number;startY:number;left:number;top:number;width:number;height:number;angle:number;centerX:number;centerY:number;startAngle:number;id:string;scrollX?:number;scrollY?:number}|null=null
    const activePointers=new Map<number,{x:number;y:number}>()
    let suppressClick=false
    let allowNextAction=false
    let lastTapAt=0
    let lastTapNode:HTMLElement|null=null
    let tapCount=0
    let previousTouchAction=document.documentElement.style.touchAction
    const keys=['color','backgroundColor','backgroundImage','fontSize','fontStyle','textAlign','textDecoration','textTransform','position','top','right','bottom','left','zIndex','flex','alignSelf','justifyContent','gap','fontFamily','fontWeight','textShadow','width','height','maxWidth','maxHeight','borderRadius','border','borderColor','borderWidth','borderStyle','padding','margin','opacity','objectFit','objectPosition','backgroundSize','backgroundRepeat','letterSpacing','lineHeight','boxShadow','transform','translate','rotate','scale','overflow','display','minWidth','minHeight','cursor','boxSizing']
    const assignIds=()=>{
      const walk=(node:HTMLElement)=>{
        if(node.dataset.bdEditorUi==='true')return
        if(!node.dataset.editorId){
          const parts:number[]=[];let cur:HTMLElement|null=node
          while(cur&&cur!==body){const parent:HTMLElement|null=cur.parentElement;if(!parent)break;parts.push(Array.prototype.indexOf.call(parent.children,cur));cur=parent}
          node.dataset.editorId='dom:'+parts.reverse().join('.')
        }
        Array.from(node.children).forEach(ch=>{if(ch instanceof HTMLElement)walk(ch)})
      }
      Array.from(body.children).forEach(ch=>{if(ch instanceof HTMLElement)walk(ch)})
    }
    const sendSelect=(node:HTMLElement)=>{
      selectedNode=node
      const anchor=node instanceof HTMLAnchorElement?node:node.closest('a')
      const image=node instanceof HTMLImageElement?node:node.querySelector('img')
      const backgroundImage=node.style.backgroundImage.match(/url\(["']?(data:image\/[a-zA-Z0-9+;=,/_-]+)["']?\)/)?.[1]||''
      const ancestors:{id:string;tag:string}[]=[]
      let p=node.parentElement
      while(p&&p!==body&&ancestors.length<8){if(p.dataset.editorId)ancestors.unshift({id:p.dataset.editorId,tag:p.tagName.toLowerCase()});p=p.parentElement}
      const directText=Array.from(node.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE&&(n.textContent||'').trim())
      const canEditText=directText.length>0&&!(node instanceof HTMLImageElement)
      const bounds=node.getBoundingClientRect();const computed=getComputedStyle(node);const styleValues=Object.fromEntries(keys.map(k=>[k,(computed as any)[k]||'']));for(const key of ['color','backgroundColor']){const match=String((computed as any)[key]||'').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);if(match)styleValues[key]='#'+[match[1],match[2],match[3]].map(v=>Number(v).toString(16).padStart(2,'0')).join('')}window.parent.postMessage({type:'bd-editor-select',id:node.dataset.editorId,tag:node.tagName.toLowerCase(),width:Math.round(bounds.width),height:Math.round(bounds.height),text:canEditText?directText.map(n=>n.textContent||'').join(''):'',canEditText,countdown:node.dataset.editorCountdown==='true',href:anchor?.getAttribute('href')||'',image:image instanceof HTMLImageElement?image.getAttribute('src')||'':backgroundImage,hidden:node.hidden,style:styleValues,ancestors},'*')
      updateBox()
    }
    const ensureBox=()=>{
      if(selectionBox)return selectionBox
      selectionBox=document.createElement('div')
      selectionBox.dataset.bdEditorUi='true'
      selectionBox.style.cssText='position:fixed;display:none;z-index:2147483647;pointer-events:none;border:2px solid #22d3ee;box-sizing:border-box;outline:1px solid rgba(0,0,0,.7)'
      const positions=['nw','n','ne','e','se','s','sw','w','rotate']
      positions.forEach(pos=>{
        const h=document.createElement('div');h.dataset.bdEditorHandle=pos;h.dataset.bdEditorUi='true'
        h.style.cssText='position:absolute;width:12px;height:12px;border:2px solid #062b3b;background:#fff;border-radius:3px;box-shadow:0 1px 5px #000;transform:translate(-50%,-50%);pointer-events:auto;touch-action:none'
        const coords:Record<string,string>={nw:'left:0;top:0',n:'left:50%;top:0',ne:'left:100%;top:0',e:'left:100%;top:50%',se:'left:100%;top:100%',s:'left:50%;top:100%',sw:'left:0;top:100%',w:'left:0;top:50%',rotate:'left:50%;top:-27px'}
        h.style.cssText+=';'+coords[pos]
        if(pos==='rotate'){h.style.background='#facc15';h.style.borderRadius='50%';h.style.cursor='grab'}
        else h.style.cursor=pos==='n'||pos==='s'?'ns-resize':pos==='e'||pos==='w'?'ew-resize':pos==='ne'||pos==='sw'?'nesw-resize':'nwse-resize'
        selectionBox!.appendChild(h)
      })
      body.appendChild(selectionBox)
      return selectionBox
    }
    const updateBox=()=>{
      if(!selectedNode||!selectedNode.isConnected){if(selectionBox)selectionBox.style.display='none';return}
      const box=ensureBox(),r=selectedNode.getBoundingClientRect()
      box.style.display='block';box.style.left=r.left+'px';box.style.top=r.top+'px';box.style.width=Math.max(1,r.width)+'px';box.style.height=Math.max(1,r.height)+'px'
    }
    const parseTranslate=(v:string)=>{const m=v.match(/(-?[\d.]+)px\s+(-?[\d.]+)px/);return m?{x:Number(m[1]),y:Number(m[2])}:{x:0,y:0}}
    let centerGuides:{vertical:HTMLDivElement;horizontal:HTMLDivElement}|null=null
    const ensureCenterGuides=()=>{
      if(centerGuides)return centerGuides
      const make=(axis:'vertical'|'horizontal')=>{
        const line=document.createElement('div')
        line.dataset.bdEditorUi='true'
        line.style.cssText=axis==='vertical'
          ? 'position:fixed;left:50%;top:0;bottom:0;width:1px;display:none;pointer-events:none;z-index:2147483646;background:rgba(34,211,238,.95);box-shadow:0 0 3px rgba(34,211,238,.8);transform:translateX(-.5px)'
          : 'position:fixed;top:50%;left:0;right:0;height:1px;display:none;pointer-events:none;z-index:2147483646;background:rgba(34,211,238,.95);box-shadow:0 0 3px rgba(34,211,238,.8);transform:translateY(-.5px)'
        body.appendChild(line)
        return line
      }
      centerGuides={vertical:make('vertical'),horizontal:make('horizontal')}
      return centerGuides
    }
    const hideCenterGuides=()=>{
      if(centerGuides){centerGuides.vertical.style.display='none';centerGuides.horizontal.style.display='none'}
    }
    const updateCenterGuides=(vertical:boolean,horizontal:boolean)=>{
      const guides=ensureCenterGuides()
      guides.vertical.style.display=vertical?'block':'none'
      guides.horizontal.style.display=horizontal?'block':'none'
    }
    const onPointerDown=(e:PointerEvent)=>{
      const target=e.target as HTMLElement|null
      if(!target)return
      if(e.pointerType==='touch'){
        activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
        if(activePointers.size>=2){
          const first=activePointers.values().next().value as {x:number;y:number}|undefined
          const point=first||{x:e.clientX,y:e.clientY}
          activeDrag={mode:'pan',startX:e.clientX,startY:e.clientY,left:0,top:0,width:0,height:0,angle:0,centerX:0,centerY:0,startAngle:0,id:'',scrollX:window.scrollX,scrollY:window.scrollY}
          suppressClick=true;e.preventDefault();e.stopPropagation()
          try{target.setPointerCapture(e.pointerId)}catch{}
          return
        }
      }
      const handle=target.closest<HTMLElement>('[data-bd-editor-handle]')
      if(handle&&selectedNode){
        e.preventDefault();e.stopPropagation()
        const rect=selectedNode.getBoundingClientRect(),pos=handle.dataset.bdEditorHandle||'move'
        const centerX=rect.left+rect.width/2,centerY=rect.top+rect.height/2
        const angle=Math.atan2(e.clientY-centerY,e.clientX-centerX)*180/Math.PI
        activeDrag={mode:pos,startX:e.clientX,startY:e.clientY,left:rect.left,top:rect.top,width:rect.width,height:rect.height,angle:parseFloat(selectedNode.style.rotate)||0,centerX,centerY,startAngle:angle,id:selectedNode.dataset.editorId||''}
        try{handle.setPointerCapture(e.pointerId)}catch{}
        return
      }
      const node=target.closest<HTMLElement>('[data-editor-id]')
      if(!node||node.dataset.bdEditorUi==='true'||node===body||node.dataset.editorAction){
        if(!activeDrag){activeDrag={mode:'pan',startX:e.clientX,startY:e.clientY,left:0,top:0,width:0,height:0,angle:0,centerX:0,centerY:0,startAngle:0,id:'',scrollX:window.scrollX,scrollY:window.scrollY};suppressClick=true;try{target.setPointerCapture(e.pointerId)}catch{}}
        return
      }
      if(selectedNode===node){
        e.preventDefault();e.stopPropagation();suppressClick=false
        const rect=selectedNode.getBoundingClientRect(),t=parseTranslate(selectedNode.style.translate)
        activeDrag={mode:'move',startX:e.clientX,startY:e.clientY,left:t.x,top:t.y,width:rect.width,height:rect.height,angle:parseFloat(selectedNode.style.rotate)||0,centerX:rect.left+rect.width/2,centerY:rect.top+rect.height/2,startAngle:0,id:selectedNode.dataset.editorId||''}
        try{(target as HTMLElement).setPointerCapture(e.pointerId)}catch{}
      }
    }
    const onPointerMove=(e:PointerEvent)=>{
      if(!activeDrag)return
      const d=activeDrag,dx=e.clientX-d.startX,dy=e.clientY-d.startY
      if(Math.hypot(dx,dy)>3)suppressClick=true
      if(d.mode==='pan'){
        e.preventDefault()
        window.scrollTo({left:Math.max(0,(d.scrollX||0)-dx),top:Math.max(0,(d.scrollY||0)-dy),behavior:'instant'})
        updateBox();return
      }
      if(!selectedNode)return
      e.preventDefault()
      if(d.mode==='move'){
        selectedNode.style.translate=(d.left+dx)+'px '+(d.top+dy)+'px'
        const guideRange=9
        const magnetRange=26
        const rect=selectedNode.getBoundingClientRect()
        const viewportCenterX=window.innerWidth/2,viewportCenterY=window.innerHeight/2
        const deltaX=viewportCenterX-(rect.left+rect.width/2)
        const deltaY=viewportCenterY-(rect.top+rect.height/2)
        const magnetX=Math.abs(deltaX)<=magnetRange,magnetY=Math.abs(deltaY)<=magnetRange
        if(magnetX||magnetY){
          const current=parseTranslate(selectedNode.style.translate)
          const correctionX=magnetX?(Math.abs(deltaX)<=guideRange?deltaX:deltaX*0.32):0
          const correctionY=magnetY?(Math.abs(deltaY)<=guideRange?deltaY:deltaY*0.32):0
          selectedNode.style.translate=(current.x+correctionX)+'px '+(current.y+correctionY)+'px'
        }
        updateCenterGuides(Math.abs(deltaX)<=guideRange,Math.abs(deltaY)<=guideRange)
      }
      else if(d.mode==='rotate'){const angle=Math.atan2(e.clientY-d.centerY,e.clientX-d.centerX)*180/Math.PI;selectedNode.style.rotate=(d.angle+angle-d.startAngle)+'deg'}
      else{let w=d.width,h=d.height;if(d.mode.includes('e'))w=Math.max(8,d.width+dx);if(d.mode.includes('w'))w=Math.max(8,d.width-dx);if(d.mode.includes('s'))h=Math.max(8,d.height+dy);if(d.mode.includes('n'))h=Math.max(8,d.height-dy);const hasDirectText=Array.from(selectedNode.childNodes).some(n=>n.nodeType===Node.TEXT_NODE&&(n.textContent||'').trim());if(hasDirectText&&!(selectedNode instanceof HTMLImageElement)){const base=parseFloat(getComputedStyle(selectedNode).fontSize)||16;const factor=Math.max(w/d.width,h/d.height);selectedNode.style.setProperty('font-size',Math.max(6,base*factor)+'px','important')}else{selectedNode.style.setProperty('width',w+'px','important');selectedNode.style.setProperty('height',h+'px','important');selectedNode.style.setProperty('max-width','none','important');selectedNode.style.setProperty('max-height','none','important');selectedNode.style.setProperty('min-width','0','important');selectedNode.style.setProperty('min-height','0','important');selectedNode.style.setProperty('box-sizing','border-box','important');if(selectedNode instanceof HTMLImageElement){selectedNode.style.setProperty('object-fit',selectedNode.style.objectFit||'contain');selectedNode.style.setProperty('flex','none','important')}else{const imgs=selectedNode.querySelectorAll<HTMLImageElement>('img');if(imgs.length===1&&selectedNode.children.length===1){const img=imgs[0];img.style.setProperty('width','100%','important');img.style.setProperty('height','100%','important');img.style.setProperty('max-width','none','important');img.style.setProperty('max-height','none','important');img.style.setProperty('object-fit',img.style.objectFit||'contain')}}}}
      updateBox()
    }
    const stopDrag=(event?:PointerEvent)=>{if(event&&event.pointerType==='touch')activePointers.delete(event.pointerId);hideCenterGuides();if(activeDrag&&activeDrag.mode!=='pan'&&selectedNode&&suppressClick){const d=activeDrag;const style={translate:selectedNode.style.translate,rotate:selectedNode.style.rotate,width:selectedNode.style.width,height:selectedNode.style.height,fontSize:selectedNode.style.fontSize,boxSizing:selectedNode.style.boxSizing};window.parent.postMessage({type:'bd-editor-transform',id:d.id,style},'*')}activeDrag=null;updateBox()}
    const onClick=(event:MouseEvent)=>{
      const target=event.target as HTMLElement|null;if(!target)return
      if(allowNextAction){allowNextAction=false;return}
      if(suppressClick){event.preventDefault();event.stopPropagation();suppressClick=false;lastTapNode=null;lastTapAt=0;return}
      let node=target.closest<HTMLElement>('[data-editor-id]')
      const countdownNode=target.closest<HTMLElement>('[data-editor-countdown="true"]')
      if(countdownNode)node=countdownNode
      if(!node||node.dataset.bdEditorUi==='true'||node===body)return
      // Selection is deliberately a double-tap gesture; a second double tap deselects.
      // Single taps never activate page navigation or controls while the editor is open.
      const now=Date.now()
      const isSecondTap=lastTapNode===node&&now-lastTapAt<520
      event.preventDefault();event.stopPropagation()
      if(!isSecondTap){
        lastTapNode=node
        lastTapAt=now
        tapCount=1
        return
      }
      lastTapNode=null
      lastTapAt=0
      tapCount=0
      if(selectedNode===node){
        selectedNode=null
        if(selectionBox)selectionBox.style.display='none'
        window.parent.postMessage({type:'bd-editor-clear'},'*')
      }else{
        sendSelect(node)
      }
    }
    const onMessage=(event:MessageEvent)=>{
      if(event.origin!==window.location.origin||event.source!==window.parent||!event.data||typeof event.data!=='object')return
      if(event.data.type==='bd-editor-command'){if(event.data.action==='open-menu')setOpen(true);if(event.data.action==='close-menu')setOpen(false)}
      if(event.data.type==='bd-editor-go'&&typeof event.data.href==='string'){const destination=new URL(event.data.href,window.location.href);if(destination.origin===window.location.origin){destination.searchParams.set('bd-editor','1');window.location.assign(destination.pathname+destination.search+destination.hash)}}
      if(event.data.type==='bd-editor-select-id'&&typeof event.data.id==='string'){const n=Array.from(document.querySelectorAll<HTMLElement>('[data-editor-id]')).find(x=>x.dataset.editorId===event.data.id);if(n)sendSelect(n)}
      if(event.data.type==='bd-editor-clear-selection'){selectedNode=null;if(selectionBox)selectionBox.style.display='none'}
      if(event.data.type==='bd-editor-unlock-selected'&&selectedNode&&event.data.id===selectedNode.dataset.editorId){
        const node=selectedNode
        const link=node.closest('a[href]')||node.querySelector('a[href]')
        const href=link?.getAttribute('href')||node.dataset.bdEditorHref
        if(!node.dataset.siteBuilderAction&&href){
          let destination:URL
          try{destination=new URL(href,window.location.href)}catch{return}
          if(destination.origin===window.location.origin){
            const message=destination.pathname==='/admin'
              ? {type:'bd-editor-open-admin'}
              : {type:'bd-editor-navigate',href:destination.href}
            window.parent.postMessage(message,window.location.origin)
            return
          }
          if(destination.protocol!=='https:')return
          window.open(destination.href,'_blank','noopener,noreferrer')
        }else{
          allowNextAction=true
          if(node.dataset.siteBuilderAction)node.dataset.bdEditorRunAction='true'
          node.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}))
        }
        selectedNode=null;if(selectionBox)selectionBox.style.display='none';window.parent.postMessage({type:'bd-editor-clear'},window.location.origin)
      }
      if(event.data.type==='bd-editor-preview'&&typeof event.data.id==='string'){
        const n=Array.from(document.querySelectorAll<HTMLElement>('[data-editor-id]')).find(x=>x.dataset.editorId===event.data.id);if(!n)return
        const cfg=event.data.config||{}
        if(cfg.action&&cfg.targetId){n.dataset.siteBuilderAction=cfg.action;n.dataset.siteBuilderTarget=cfg.targetId;n.dataset.siteBuilderOpenAnimation=cfg.openAnimation||'fade';n.dataset.siteBuilderClickAnimation=cfg.clickAnimation||'press'}else{delete n.dataset.siteBuilderAction;delete n.dataset.siteBuilderTarget}
        if(cfg.text!=null){const nodes=Array.from(n.childNodes).filter(x=>x.nodeType===Node.TEXT_NODE&&(x.textContent||'').trim());if(nodes.length){nodes[0].textContent=String(cfg.text);nodes.slice(1).forEach(x=>x.textContent='')}else if(n.children.length===0)n.textContent=String(cfg.text)}
        if(cfg.countdown===true)n.dataset.editorCountdown='true';else if(cfg.countdown===false&&n.dataset.builderCreated==='true')delete n.dataset.editorCountdown
        if(typeof cfg.countdownEnd==='string')n.dataset.editorCountdownEnd=cfg.countdownEnd
        if(typeof cfg.hidden==='boolean')n.hidden=cfg.hidden
        if(cfg.style)for(const [k,v]of Object.entries(cfg.style))if(keys.includes(k)&&typeof v==='string'){if(k==='color'){n.style.setProperty('color',v,'important')}else(n.style as any)[k]=v};if((cfg.style?.width||cfg.style?.height)&&n.children.length===1&&n.firstElementChild instanceof HTMLImageElement){const image=n.firstElementChild;image.style.setProperty('width','100%','important');image.style.setProperty('height','100%','important');image.style.setProperty('max-width','none','important');image.style.setProperty('max-height','none','important');image.style.setProperty('object-fit',cfg.style?.objectFit||'contain','important')}
        const img=n instanceof HTMLImageElement?n:n.querySelector('img');if(typeof cfg.image==='string'&&cfg.image.startsWith('data:image/')){if(img instanceof HTMLImageElement){img.src=cfg.image;img.style.display='block';img.style.width='100%';img.style.height='100%';img.style.maxWidth='none';img.style.objectFit=cfg.style?.objectFit||'contain';img.style.objectPosition=cfg.style?.objectPosition||'center';img.style.borderRadius=cfg.style?.borderRadius||n.style.borderRadius||''}else{n.style.backgroundImage='url("'+cfg.image+'")';n.style.backgroundSize=cfg.style?.backgroundSize||(cfg.style?.objectFit==='contain'?'contain':cfg.style?.objectFit==='fill'?'100% 100%':'cover');n.style.backgroundPosition=cfg.style?.objectPosition||'center';n.style.backgroundRepeat=cfg.style?.backgroundRepeat||'no-repeat';if(cfg.style?.borderRadius)n.style.overflow='hidden'}}
        if(typeof cfg.href==='string'){const link=n.closest('a');if(link)link.setAttribute('href',cfg.href);else{n.dataset.bdEditorHref=cfg.href;if(cfg.href)n.style.cursor='pointer'}}
        if(n===selectedNode)updateBox()
      }
    }
    assignIds()
    const observer=new MutationObserver(()=>{assignIds();updateBox()})
    observer.observe(body,{childList:true,subtree:true})
    document.documentElement.style.touchAction='auto'
    document.addEventListener('click',onClick,true);document.addEventListener('pointerdown',onPointerDown,true);document.addEventListener('pointermove',onPointerMove,true);document.addEventListener('pointerup',stopDrag,true);document.addEventListener('pointercancel',stopDrag,true)
    window.addEventListener('scroll',updateBox,true);window.addEventListener('resize',updateBox);window.addEventListener('message',onMessage)
    return()=>{observer.disconnect();document.documentElement.style.touchAction=previousTouchAction;document.body.classList.remove('bd-visual-editor-mode');document.removeEventListener('click',onClick,true);document.removeEventListener('pointerdown',onPointerDown,true);document.removeEventListener('pointermove',onPointerMove,true);document.removeEventListener('pointerup',stopDrag,true);document.removeEventListener('pointercancel',stopDrag,true);window.removeEventListener('scroll',updateBox,true);window.removeEventListener('resize',updateBox);window.removeEventListener('message',onMessage);selectionBox?.remove()}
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
      <TesterScreenLock isTester={serverIsTester} isAdmin={serverIsAdmin} initialConfig={initialScreenLock} />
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
