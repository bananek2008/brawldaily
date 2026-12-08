'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { Archive, Backpack, BarChart3, CalendarCheck, CalendarDays, ChartColumn, Coins, Compass, Crown, Gamepad2, Gift, Globe, Heart, Home, Layers, Link2, Search, Settings, Shield, ShoppingBag, Shuffle, Sparkles, Star, Target, Ticket, Trophy, User, Users, Wrench, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Card } from './ui-bits'
import { CustomSelect } from './custom-select'
import { fetcher, send } from './use-api'

type Item={href:string;pl:string;en:string;icon:string}
const ICONS:Record<string,LucideIcon>={Home,Target,Sparkles,Coins,ShoppingBag,Ticket,Backpack,Trophy,Users,User,Link2,ChartColumn,Layers,CalendarDays,Search,Shuffle,Heart,Archive,Settings,Gift,Star,Zap,Shield,Gamepad2,Crown,CalendarCheck,BarChart3,Compass,Globe,Wrench}
const OPTIONS=Object.keys(ICONS)
const field='min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm'
export function NavigationAdmin(){
 const {data,mutate,error}=useSWR<{items:Item[]}>('/api/nav-config',fetcher)
 const [selected,setSelected]=useState('')
 const [pl,setPl]=useState('')
 const [en,setEn]=useState('')
 const [icon,setIcon]=useState('Home')
 const [busy,setBusy]=useState(false)
 const [note,setNote]=useState('')
 const items=data?.items??[]
 const current=items.find(x=>x.href===selected)??items[0]
 useEffect(()=>{if(!selected&&items[0]){setSelected(items[0].href);setPl(items[0].pl);setEn(items[0].en);setIcon(items[0].icon)}},[items,selected])
 function choose(item:Item){setSelected(item.href);setPl(item.pl);setEn(item.en);setIcon(item.icon);setNote('')}
 async function save(){
  if(!current||busy)return
  setBusy(true);setNote('')
  const result=await send('/api/admin/nav-config','POST',{href:current.href,pl,en,icon})
  setNote(result.ok?'Zapisano nazwę i ikonę pozycji menu.':`Błąd zapisu: ${result.data?.error??result.status}`)
  if(result.ok)await mutate()
  setBusy(false)
 }
 if(error)return <p role="alert" className="text-sm text-destructive">Nie udało się pobrać konfiguracji menu.</p>
 if(!data)return <p role="status" className="text-sm text-muted-foreground">Ładowanie menu…</p>
 const Preview=ICONS[icon]??Home
 return <div className="flex flex-col gap-3">
  <Card><h2 className="font-heading text-lg font-bold">Wygląd pozycji menu</h2><p className="mt-1 text-sm text-muted-foreground">Zmieniasz etykietę i ikonę konkretnej zakładki w menu pod przyciskiem trzech kresek oraz w nawigacji desktopowej. Adresy i działanie zakładek pozostają bez zmian.</p>
   <label className="mt-4 block text-sm font-semibold">Wybierz zakładkę<CustomSelect ariaLabel='Wybierz zakładkę' className={field+' mt-1'} value={current?.href??''} onChange={value=>{const x=items.find(i=>i.href===value);if(x)choose(x)}} options={items.map(i=>({value:i.href,label:i.pl+' · '+i.href}))} /></label>
  </Card>
  {current&&<Card>
   <div className="mb-4 flex items-center gap-3 rounded-2xl border border-border bg-secondary/60 p-3"><span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Preview className="size-6"/></span><span><span className="block text-xs text-muted-foreground">Podgląd pozycji</span><strong>{pl||current.pl}</strong></span></div>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm font-semibold">Nazwa polska<input className={field+' mt-1'} maxLength={40} value={pl} onChange={e=>setPl(e.target.value)}/></label>
    <label className="text-sm font-semibold">Nazwa angielska<input className={field+' mt-1'} maxLength={40} value={en} onChange={e=>setEn(e.target.value)}/></label>
   </div>
   <label className="mt-3 block text-sm font-semibold">Ikona<CustomSelect ariaLabel='Ikona' className={field+' mt-1'} value={icon} onChange={setIcon} options={OPTIONS.map(x=>({value:x,label:x}))} /></label>
   <button type="button" disabled={busy||!pl.trim()||!en.trim()} onClick={()=>void save()} className="mt-4 min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy?'Zapisywanie…':'Zapisz pozycję menu'}</button>
   <p role="status" className="mt-3 text-sm text-accent">{note}</p>
  </Card>}
  <Card><h3 className="font-heading font-bold">Wszystkie pozycje</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{items.map(item=>{const Icon=ICONS[item.icon]??Home;return <button key={item.href} type="button" onClick={()=>choose(item)} className={'flex min-h-12 items-center gap-3 rounded-xl border p-3 text-left transition-colors '+((current?.href===item.href)?'border-primary bg-primary/10':'border-border bg-secondary/40 hover:bg-secondary')}><Icon className="size-5 text-primary"/><span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.pl}</span><span className="text-xs text-muted-foreground">{item.href}</span></button>})}</div></Card>
 </div>
}
