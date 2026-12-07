'use client'
import useSWR from 'swr'
import {useMemo,useState} from 'react'
import {fetcher,send} from '@/components/use-api'
const cats=[['all','Wszystko'],['badge','Odznaki'],['avatar_frame','Ramki'],['profile_theme','Motywy profilu'],['ui_theme','Motywy interfejsu'],['visual_effect','Efekty'],['title','Tytuły'],['decoration','Dekoracje'],['profile_icon','Ikony'],['cosmetic_set','Pozostałe']] as const
const slots=['badge','avatar_frame','profile_theme','ui_theme','visual_effect','title','decoration']
const rarity:Record<string,string>={common:'Zwykły',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny',exclusive:'Ekskluzywny'}
const rarityStyle:Record<string,string>={common:'border-slate-400/40 text-slate-300',rare:'border-sky-400/50 text-sky-300',epic:'border-violet-400/50 text-violet-300',legendary:'border-amber-300/60 text-amber-200',exclusive:'border-fuchsia-400/60 text-fuchsia-200'}
export function SeasonsCollection(){
 const {data,mutate,isLoading}=useSWR('/api/seasons/cosmetics',fetcher)
 const [cat,setCat]=useState('all'),[busy,setBusy]=useState(''),[note,setNote]=useState('')
 const items=useMemo(()=>data?.items?.filter((x:any)=>cat==='all'||x.category===cat)??[],[data,cat])
 async function equip(item:any){const slot=item.category;setBusy(item.id);const r=await send<any>('/api/seasons/cosmetics','PATCH',{slot,cosmeticId:item.equipped_slot?null:item.id});setBusy('');setNote(r.ok?'Zapisano wyposażenie.':r.data.error==='not_owned'?'Nie posiadasz tego przedmiotu.':'Nie udało się zmienić wyposażenia.');if(r.ok)await mutate()}
 if(isLoading||!data)return <p className="text-sm text-muted-foreground">Ładowanie kolekcji…</p>
 return <div className="flex flex-col gap-4">
  <section className="rounded-3xl border border-violet-400/20 bg-gradient-to-br from-violet-500/10 to-cyan-500/5 p-5"><p className="text-xs font-black uppercase tracking-[.2em] text-violet-400">Twoja kolekcja</p><h1 className="mt-1 font-heading text-3xl font-bold">Sezonowe kosmetyki</h1><p className="mt-1 text-sm text-muted-foreground">Przedmioty zdobyte w sezonach pozostają na Twoim koncie również po ich zakończeniu.</p><p className="mt-3 text-sm font-bold">{data.items.filter((x:any)=>x.owned).length} posiadanych · {data.items.length} w katalogu</p></section>
  <div className="flex gap-2 overflow-x-auto pb-1">{cats.map(([id,label])=><button key={id} onClick={()=>setCat(id)} className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-bold ${cat===id?'border-primary bg-primary text-primary-foreground':'border-border bg-card'}`}>{label}</button>)}</div>
  <p role="status" className="text-sm text-muted-foreground">{note}</p>
  {!items.length?<div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">Brak przedmiotów w tej kategorii. Zdobywaj nagrody w karnecie sezonowym.</div>:<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map((x:any)=><article key={x.id} className={`overflow-hidden rounded-3xl border bg-card ${x.owned?'border-violet-400/30':'border-border opacity-75'}`}>
   <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-violet-950 to-cyan-950">{x.image_url?<img src={x.image_url} alt={x.name} className="size-full object-contain p-4"/>:<span className="rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-black uppercase tracking-[.2em] text-white/65">{x.category.replace('_',' ')}</span>}{!x.owned&&<span className="absolute right-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">Zablokowany</span>}</div>
   <div className="p-4"><div className="flex items-start justify-between gap-2"><h2 className="font-heading font-bold">{x.name}</h2><span className={'shrink-0 rounded-full border bg-secondary/60 px-2 py-1 text-[10px] font-bold '+(rarityStyle[x.rarity]??'border-border text-muted-foreground')}>{rarity[x.rarity]??x.rarity}</span></div><p className="mt-2 min-h-10 text-sm text-muted-foreground">{x.description}</p><p className="mt-3 text-xs text-muted-foreground">{x.season_name?'Sezon: '+x.season_name:'Kosmetyk sezonowy'}</p>{x.owned&&slots.includes(x.category)&&<button disabled={busy!==''||(!x.active&&!x.equipped_slot)||!x.equippable} onClick={()=>void equip(x)} className="mt-3 min-h-10 w-full rounded-xl bg-secondary px-3 text-sm font-bold disabled:opacity-40">{busy===x.id?'Zapisywanie…':!x.equippable?'Wyposażanie wyłączone':x.equipped_slot?'Zdejmij':'Wyposaż'}</button>}{x.owned&&!slots.includes(x.category)&&<p className="mt-3 text-xs font-semibold text-emerald-400">Przedmiot w kolekcji</p>}</div>
  </article>)}</div>}
 </div>
}
