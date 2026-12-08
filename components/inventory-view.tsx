'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Backpack, Check, Search, Sparkles } from 'lucide-react'
import { AuthGate } from './auth-gate'
import { Card } from './ui-bits'
import { CustomSelect } from './custom-select'
import { fetcher } from './use-api'
import { SeasonsCollection } from '@/components/seasons-collection'

type Category = 'all' | 'pin' | 'spray' | 'profile_icon' | 'title' | 'profile_theme'
type Item = { id:string; name:string; description:string; category:Exclude<Category,'all'>; rarity:string; image_url:string|null; emoji:string; purchased_at:string; bonus_config:Record<string,number>; grant_type:string }
type Equipped = { pinIds:string[]; sprayIds:string[]; profileIconId:string|null; titleId:string|null; profileThemeId:string|null }
type Data = { items:Item[]; equipped:Equipped; bonuses:{daily:number;weekly:number;monthly:number;event:number;cap:Record<string,number>}; activeEvents:{id:string;name:string;ends_at:string;bonus_config:Record<string,number>}[] }
const cats:{id:Category;label:string}[]=[{id:'all',label:'Wszystko'},{id:'pin',label:'Piny'},{id:'spray',label:'Spraye'},{id:'profile_icon',label:'Ikony'},{id:'title',label:'Tytuły'},{id:'profile_theme',label:'Motywy / tła'},]
const rarities=['common','rare','epic','mythic','legendary','limited']
const rarityName:Record<string,string>={common:'Pospolity',rare:'Rzadki',epic:'Epicki',mythic:'Mityczny',legendary:'Legendarny',limited:'Limitowany'}
function InventoryInner(){
 const {data,error,mutate}=useSWR<Data>('/api/inventory',fetcher)
 const [category,setCategory]=useState<Category>('all'),[rarity,setRarity]=useState('all'),[search,setSearch]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 const [pins,setPins]=useState<string[]|null>(null),[sprays,setSprays]=useState<string[]|null>(null),[icon,setIcon]=useState<string|null|undefined>(undefined),[title,setTitle]=useState<string|null|undefined>(undefined),[theme,setTheme]=useState<string|null|undefined>(undefined)
 const equipped=data?.equipped
 const currentPins=pins??equipped?.pinIds??[],currentSprays=sprays??equipped?.sprayIds??[],currentIcon=icon===undefined?equipped?.profileIconId??null:icon,currentTitle=title===undefined?equipped?.titleId??null:title,currentTheme=theme===undefined?equipped?.profileThemeId??null:theme
 const shown=useMemo(()=>data?.items.filter(i=>(category==='all'||i.category===category)&&(rarity==='all'||i.rarity===rarity)&&(`${i.name} ${i.description}`.toLowerCase().includes(search.toLowerCase())))??[],[data,category,rarity,search])
 const save=async()=>{
  if(!data||busy)return;setBusy(true);setNotice('')
  try{const r=await fetch('/api/inventory',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({pinIds:currentPins,sprayIds:currentSprays,profileIconId:currentIcon,titleId:currentTitle,profileThemeId:currentTheme})});const j=await r.json();if(!r.ok){setNotice(j.error==='not_owned'?'Możesz wyposażyć tylko posiadane przedmioty.':'Nie udało się zapisać wyposażenia.');return}await mutate();setPins(null);setSprays(null);setIcon(undefined);setTitle(undefined);setTheme(undefined);setNotice('Wyposażenie zapisane!')}catch{setNotice('Błąd połączenia. Spróbuj ponownie.')}finally{setBusy(false)}
 }
 const toggle=(item:Item)=>{
  if(item.category==='pin')setPins(old=>{const a=old??equipped?.pinIds??[];return a.includes(item.id)?a.filter(x=>x!==item.id):a.length<3?[...a,item.id]:a})
  if(item.category==='spray')setSprays(old=>{const a=old??equipped?.sprayIds??[];return a.includes(item.id)?a.filter(x=>x!==item.id):a.length<3?[...a,item.id]:a})
  if(item.category==='profile_icon')setIcon(currentIcon===item.id?null:item.id)
  if(item.category==='title')setTitle(currentTitle===item.id?null:item.id)
  if(item.category==='profile_theme')setTheme(currentTheme===item.id?null:item.id)
 }
 const isOn=(i:Item)=>i.category==='pin'?currentPins.includes(i.id):i.category==='spray'?currentSprays.includes(i.id):i.category==='profile_icon'?currentIcon===i.id:i.category==='title'?currentTitle===i.id:i.category==='profile_theme'?currentTheme===i.id:false
 if(error)return <p role="alert" className="text-sm text-destructive">Nie udało się wczytać ekwipunku.</p>
 if(!data)return <p role="status" className="text-sm text-muted-foreground">Ładowanie ekwipunku…</p>
 const byId=(id:string|null)=>data.items.find(i=>i.id===id)
 const iconItem=byId(currentIcon),titleItem=byId(currentTitle),themeItem=byId(currentTheme)
 return <div className="flex flex-col gap-5">
  <Card className="overflow-hidden"><div className="relative flex flex-wrap items-center gap-4 rounded-2xl p-4" style={themeItem?.image_url?{backgroundImage:`linear-gradient(90deg,rgba(0,0,0,.7),rgba(0,0,0,.15)),url("${themeItem.image_url}")`,backgroundSize:'cover',backgroundPosition:'center'}:undefined}><div className="flex size-16 items-center justify-center overflow-hidden rounded-2xl bg-primary/15 text-4xl">{iconItem?.image_url?<img src={iconItem.image_url} alt="" className="size-full object-contain"/>:iconItem?.emoji??'👤'}</div><div className="min-w-0 flex-1"><p className={`text-xs font-bold uppercase tracking-wider ${themeItem?.image_url?'text-white/80':'text-muted-foreground'}`}>Podgląd profilu</p><h2 className={`font-heading text-xl font-bold ${themeItem?.image_url?'text-white':'text-foreground'}`}>{titleItem?.name??'Twój profil'}</h2><p className={`text-sm ${themeItem?.image_url?'text-white/80':'text-muted-foreground'}`}>{currentPins.length} pinów · {currentSprays.length} sprayów · {themeItem?.name??'Domyślne tło'}</p></div><div className="flex flex-wrap gap-2">{[...currentPins,...currentSprays].map(id=>{const i=byId(id);return i?<span key={id} title={i.name} className="flex size-10 items-center justify-center overflow-hidden rounded-xl bg-secondary text-2xl">{i.image_url?<img src={i.image_url} alt="" className="size-full object-contain"/>:i.emoji}</span>:null})}</div></div></Card>
  <Card className="border-primary/30"><h2 className="mb-3 font-heading font-bold">Aktywne bonusy do BrawlCoins</h2><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{([['daily','Dzienne'],['weekly','Tygodniowe'],['monthly','Miesięczne'],['event','Wydarzenia i osiągnięcia']] as const).map(([k,label])=><div key={k} className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold text-primary">+{data.bonuses[k]}%</p><p className="text-[10px] text-muted-foreground">Limit +{data.bonuses.cap[k]}%</p></div>)}</div>{data.activeEvents.map(e=><p key={e.id} className="mt-3 rounded-xl bg-primary/5 px-3 py-2 text-xs">{e.name}: czasowy bonus +{e.bonus_config.event??0}% do {new Date(e.ends_at).toLocaleString('pl-PL')}</p>)}</Card>
  <div className="flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Szukaj w ekwipunku…" className="min-h-12 w-full rounded-2xl border border-border bg-card pl-10 pr-4 text-sm outline-none focus:border-primary"/></label><CustomSelect ariaLabel='Rzadkość przedmiotu' value={rarity} onChange={setRarity} className='min-h-12 rounded-2xl border border-border bg-card px-4 text-sm' options={[{value:'all',label:'Każda rzadkość'},...rarities.map(x=>({value:x,label:rarityName[x]}))]} /></div>
  <div className="flex gap-2 overflow-x-auto pb-1">{cats.map(c=><button key={c.id} onClick={()=>setCategory(c.id)} className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold ${category===c.id?'border-primary bg-primary text-primary-foreground':'border-border bg-card'}`}>{c.label}</button>)}</div>
  {notice&&<p role="status" className="rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold">{notice}</p>}
  {shown.length===0?<Card className="py-10 text-center"><Backpack className="mx-auto mb-2 size-8 text-muted-foreground"/><p className="font-semibold">Nie znaleziono przedmiotów</p><p className="mt-1 text-sm text-muted-foreground">Kup przedmioty w <a className="text-primary underline" href="/market">Market</a>, aby pojawiły się tutaj.</p></Card>:<ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown.map(i=><li key={i.id}><article className={`flex h-full flex-col rounded-3xl border bg-card p-4 ${isOn(i)?'border-primary':'border-border'}`}><div className="flex items-center gap-3"><div className="relative flex size-14 items-center justify-center rounded-2xl bg-secondary text-3xl"><span>{i.emoji}</span>{i.image_url&&<img src={i.image_url} alt="" className="absolute max-h-12 max-w-12 object-contain" onError={e=>e.currentTarget.remove()}/>}</div><div className="min-w-0 flex-1"><h3 className="font-heading font-bold">{i.name}</h3><p className="text-xs text-muted-foreground">{rarityName[i.rarity]??i.rarity}</p></div>{isOn(i)&&<span className="rounded-full bg-primary/15 px-2 py-1 text-xs font-bold text-primary"><Check className="inline size-3"/> Wyposażono</span>}</div><p className="mt-3 flex-1 text-sm text-muted-foreground">{i.description}</p>{Object.entries(i.bonus_config??{}).length>0&&<p className="mt-2 rounded-xl bg-primary/10 px-3 py-2 text-xs font-bold text-primary">Bonus: {Object.entries(i.bonus_config).map(([k,v])=>k+' +'+v+'%').join(' · ')}</p>}<p className="mt-3 text-xs text-muted-foreground">{i.grant_type==='reward'?'Nagroda z systemu Dropów':i.grant_type==='collection_reward'?'Nagroda kolekcjonerska':'Zakup'}: {new Date(i.purchased_at).toLocaleDateString('pl-PL')}</p><button onClick={()=>toggle(i)} className="mt-3 min-h-11 rounded-2xl bg-secondary px-4 text-sm font-bold">{isOn(i)?'Zdejmij':'Wyposaż'}</button></article></li>)}</ul>}
  <button onClick={save} disabled={busy} className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-50">{busy?'Zapisywanie…':'Zapisz wyposażenie'}</button>
  <p className="text-xs text-muted-foreground"><Sparkles className="mr-1 inline size-3"/>Możesz wyposażyć maksymalnie 3 piny i 3 spraye. Ikona oraz tytuł są pojedyncze.</p>
 </div>
}
export function InventoryView(){return <AuthGate reason="Ekwipunek jest dostępny po zalogowaniu.">{()=> <div className="flex flex-col gap-6"><InventoryInner/><div className="border-t border-border pt-6"><SeasonsCollection/></div></div>}</AuthGate>}
