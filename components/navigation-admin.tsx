'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { Archive, Backpack, BarChart3, CalendarCheck, CalendarDays, ChartColumn, Coins, Compass, Crown, Gamepad2, Gift, Globe, Heart, Home, Layers, Link2, Search, Settings, Shield, ShoppingBag, Shuffle, Sparkles, Star, Target, Ticket, Trophy, User, Users, Wrench, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Card } from './ui-bits'
import { CustomSelect } from './custom-select'
import { fetcher, send } from './use-api'

type Item={href:string;pl:string;en:string;icon:string;imageDataUrl:string|null;visible:boolean}
const ICONS:Record<string,LucideIcon>={Home,Target,Sparkles,Coins,ShoppingBag,Ticket,Backpack,Trophy,Users,User,Link2,ChartColumn,Layers,CalendarDays,Search,Shuffle,Heart,Archive,Settings,Gift,Star,Zap,Shield,Gamepad2,Crown,CalendarCheck,BarChart3,Compass,Globe,Wrench}
const OPTIONS=Object.keys(ICONS)
const field='min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm'
export function NavigationAdmin(){
 const {data,mutate,error}=useSWR<{items:Item[]}>('/api/nav-config',fetcher)
 const [selected,setSelected]=useState('')
 const [pl,setPl]=useState('')
 const [en,setEn]=useState('')
 const [icon,setIcon]=useState('Home')
 const [visible,setVisible]=useState(true)
 const [image,setImage]=useState<string|null>(null)
 const [busy,setBusy]=useState(false)
 const [note,setNote]=useState('')
 const items=data?.items??[]
 const current=items.find(x=>x.href===selected)??items[0]
 useEffect(()=>{
  if(!items.length)return
  const item=items.find(x=>x.href===selected)??items[0]
  if(!selected)setSelected(item.href)
  setPl(item.pl);setEn(item.en);setIcon(item.icon);setVisible(item.visible!==false);setImage(item.imageDataUrl??null)
 },[items,selected])
 function choose(item:Item){setSelected(item.href);setPl(item.pl);setEn(item.en);setIcon(item.icon);setVisible(item.visible!==false);setImage(item.imageDataUrl??null);setNote('')}
 function stage(file?:File){
  if(!file)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>950*1024){setNote('Wybierz PNG, JPG lub WebP o rozmiarze do 950 KB.');return}
  const reader=new FileReader()
  reader.onload=()=>{if(typeof reader.result==='string'){setImage(reader.result);setNote('Podgląd grafiki gotowy. Kliknij „Zapisz pozycję menu”, aby ją opublikować.')}}
  reader.onerror=()=>setNote('Nie udało się odczytać pliku.')
  reader.readAsDataURL(file)
 }
 async function save(){
  if(!current||busy)return
  setBusy(true);setNote('')
  const result=await send('/api/admin/nav-config','POST',{href:current.href,pl,en,icon,visible,dataUrl:image})
  setNote(result.ok?'Zapisano grafikę i ustawienia pozycji menu.':`Błąd zapisu: ${result.data?.error??result.status}`)
  if(result.ok)await mutate()
  setBusy(false)
 }
 if(error)return <p role="alert" className="text-sm text-destructive">Nie udało się pobrać konfiguracji menu.</p>
 if(!data)return <p role="status" className="text-sm text-muted-foreground">Ładowanie menu…</p>
 const Preview=ICONS[icon]??Home
 return <div className="flex flex-col gap-3">
  <Card>
   <h2 className="font-heading text-lg font-bold">Edytor graficznego menu</h2>
   <p className="mt-1 text-sm text-muted-foreground">Każda pozycja prowadzi do istniejącej podstrony. Możesz wgrać własny obraz przycisku, zmienić podpis i ikonę albo tymczasowo ukryć pozycję. Bez własnej grafiki pojawi się gotowy przycisk w stylu BrawlDaily.</p>
   <label className="mt-4 block text-sm font-semibold">Wybierz zakładkę
    <CustomSelect ariaLabel="Wybierz zakładkę" className={field+' mt-1'} value={current?.href??''} onChange={value=>{const x=items.find(i=>i.href===value);if(x)choose(x)}} options={items.map(i=>({value:i.href,label:i.pl+' · '+i.href}))}/>
   </label>
  </Card>
  {current&&<Card>
   <div className="mb-4 flex items-center gap-3 rounded-2xl border border-border bg-secondary/60 p-3">
    <span className="flex size-12 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground">{image?<img src={image} alt="" className="size-full object-contain"/>:<Preview className="size-6"/>}</span>
    <span className="min-w-0"><span className="block text-xs text-muted-foreground">Podgląd pozycji</span><strong>{pl||current.pl}</strong><span className="block truncate text-xs text-muted-foreground">{current.href}</span></span>
   </div>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm font-semibold">Nazwa polska<input className={field+' mt-1'} maxLength={40} value={pl} onChange={e=>setPl(e.target.value)}/></label>
    <label className="text-sm font-semibold">Nazwa angielska<input className={field+' mt-1'} maxLength={40} value={en} onChange={e=>setEn(e.target.value)}/></label>
   </div>
   <label className="mt-3 block text-sm font-semibold">Ikona zastępcza<CustomSelect ariaLabel="Ikona zastępcza" className={field+' mt-1'} value={icon} onChange={setIcon} options={OPTIONS.map(x=>({value:x,label:x}))}/></label>
   <div className="mt-4 rounded-2xl border border-border p-3">
    <h3 className="text-sm font-bold">Grafika przycisku</h3>
    <p className="mt-1 text-xs text-muted-foreground">PNG, JPG lub WebP do 950 KB. Grafika zostanie dopasowana do szerokości ramki bez przycinania.</p>
    {image&&<div className="mt-3 flex min-h-20 items-center justify-center rounded-xl bg-slate-950/50 p-2"><img src={image} alt="Podgląd grafiki przycisku" className="max-h-28 max-w-full object-contain"/></div>}
    <div className="mt-3 flex flex-wrap gap-2">
     <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-secondary px-4 text-sm font-bold">Wybierz grafikę<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={e=>{stage(e.target.files?.[0]);e.currentTarget.value=''}}/></label>
     {image&&<button type="button" disabled={busy} onClick={()=>setImage(null)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold">Usuń grafikę</button>}
    </div>
   </div>
   <label className="mt-4 flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)} className="size-5"/> Pokazuj tę zakładkę w menu</label>
   <button type="button" disabled={busy||!pl.trim()||!en.trim()} onClick={()=>void save()} className="mt-4 min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy?'Zapisywanie…':'Zapisz pozycję menu'}</button>
   <p role="status" className="mt-3 text-sm text-accent">{note}</p>
  </Card>}
  <Card>
   <h3 className="font-heading font-bold">Wszystkie podstrony</h3>
   <p className="mt-1 text-xs text-muted-foreground">Wybierz dowolną pozycję, aby przygotować jej grafikę. Ukrycie przycisku nie usuwa podstrony ani jej danych.</p>
   <div className="mt-3 grid gap-2 sm:grid-cols-2">{items.map(item=>{const Icon=ICONS[item.icon]??Home;return <button key={item.href} type="button" onClick={()=>choose(item)} className={'flex min-h-12 items-center gap-3 rounded-xl border p-3 text-left transition-colors '+((current?.href===item.href)?'border-primary bg-primary/10':'border-border bg-secondary/40 hover:bg-secondary')}><span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/15 text-primary">{item.imageDataUrl?<img src={item.imageDataUrl} alt="" className="size-full object-contain"/>:<Icon className="size-5"/>}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.pl}</span><span className="text-xs text-muted-foreground">{item.visible?'Widoczna':'Ukryta'}</span></button>})}</div>
  </Card>
 </div>
}
