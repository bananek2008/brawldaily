'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Card } from './ui-bits'
import { CustomSelect } from './custom-select'
import { CurrencyMark } from './currency-mark'
import { fetcher } from './use-api'

type Item={id:string;name:string;description:string;category:string;rarity:string;price:number;image_url:string|null;emoji:string;bonus_config:Record<string,number>;offer_type:string;featured:boolean;active:boolean;starts_at:string|null;ends_at:string|null}
const cats=[['pin','Piny'],['spray','Spraye'],['profile_icon','Ikony profilu'],['title','Tytuły'],['profile_theme','Motywy / tła']]
const rarities=[['common','Pospolity'],['rare','Rzadki'],['epic','Epicki'],['mythic','Mityczny'],['legendary','Legendarny'],['limited','Limitowany']]
const offers=[['standard','Standard'],['new','Nowość'],['featured','Polecane'],['limited','Limitowana oferta'],['seasonal','Sezonowa'],['rotating','Rotacja tygodniowa']]
const input='min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm'
const blank=()=>({id:'',name:'',description:'',category:'pin',rarity:'common',price:'120',emoji:'✨',imageUrl:'',daily:'0',weekly:'0',monthly:'0',event:'0',offerType:'standard',featured:false,startsAt:'',endsAt:''})
export function MarketAdminPanel(){
 const {data,mutate,error}=useSWR<{items:Item[]}>('/api/admin/market',fetcher)
 const [category,setCategory]=useState('pin'),[form,setForm]=useState(blank()),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[search,setSearch]=useState('')
 const items=useMemo(()=>data?.items.filter(x=>x.category===category&&(`${x.name} ${x.description}`.toLowerCase().includes(search.toLowerCase())))??[],[data,category,search])
 const set=(key:string,value:any)=>setForm(old=>({...old,[key]:value}))
 async function save(){
  setBusy(true);setNotice('')
  try{
   const r=await fetch('/api/admin/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',id:form.id||undefined,name:form.name,description:form.description,category:form.category,rarity:form.rarity,price:Number(form.price),emoji:form.emoji,imageUrl:form.imageUrl||null,bonusConfig:{daily:Number(form.daily),weekly:Number(form.weekly),monthly:Number(form.monthly),event:Number(form.event)},offerType:form.offerType,featured:form.featured,startsAt:form.startsAt?new Date(form.startsAt).toISOString():null,endsAt:form.endsAt?new Date(form.endsAt).toISOString():null})})
   const j=await r.json();if(!r.ok){setNotice('Błąd zapisu: '+(j.error==='category_locked'?'Nie można zmienić kategorii przedmiotu, który jest już w czyimś ekwipunku.':j.error??r.status));return}
   setNotice('Oferta zapisana.');setForm(blank());await mutate()
  }catch{setNotice('Błąd połączenia.')}finally{setBusy(false)}
 }
 async function archive(item:Item){
  if(!confirm('Ukryć ofertę „'+item.name+'”? Zakupy i dane użytkowników pozostaną zachowane.'))return
  const r=await fetch('/api/admin/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'archive',id:item.id})})
  const j=await r.json();setNotice(r.ok?'Oferta została ukryta.':'Błąd: '+(j.error??r.status));await mutate()
 }
 function edit(item:Item){
  setForm({id:item.id,name:item.name,description:item.description,category:item.category,rarity:item.rarity,price:String(item.price),emoji:item.emoji,imageUrl:item.image_url??'',daily:String(item.bonus_config?.daily??0),weekly:String(item.bonus_config?.weekly??0),monthly:String(item.bonus_config?.monthly??0),event:String(item.bonus_config?.event??0),offerType:item.offer_type,featured:item.featured,startsAt:item.starts_at?new Date(item.starts_at).toLocaleString('sv-SE').replace(' ','T').slice(0,16):'',endsAt:item.ends_at?new Date(item.ends_at).toLocaleString('sv-SE').replace(' ','T').slice(0,16):''})
  window.scrollTo({top:0,behavior:'smooth'})
 }
 async function upload(file?:File){
  if(!file)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)){setNotice('Grafika musi być PNG, JPG lub WebP.');return}
  if(file.size>8*1024*1024){setNotice('Plik może mieć maksymalnie 8 MB.');return}
  try{
   const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file)})
   const img=await new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=dataUrl})
   const canvas=document.createElement('canvas');const maxDimension=form.category==='profile_theme'?1600:512;const scale=Math.min(1,maxDimension/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('canvas')
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
   set('imageUrl',canvas.toDataURL('image/webp',0.84));setNotice('Grafika przygotowana i zoptymalizowana. Zapisz ofertę, aby ją utrwalić.')
  }catch{setNotice('Nie udało się przetworzyć grafiki.')}
 }
 if(error)return <p role="alert">Nie udało się załadować Market panelu.</p>
 if(!data)return <p role="status">Ładowanie ofert Marketu…</p>
 return <div className="flex flex-col gap-4">
  <Card><div className="flex flex-wrap gap-2" role="tablist" aria-label="Kategorie ofert Marketu">{cats.map(([id,label])=><button key={id} role="tab" aria-selected={category===id} onClick={()=>{setCategory(id);setForm({...blank(),category:id})}} className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${category===id?'border-primary bg-primary text-primary-foreground':'border-border bg-secondary'}`}>{label} <span className="opacity-70">({data.items.filter(x=>x.category===id&&x.active).length})</span></button>)}</div></Card>
  <Card><div className="flex items-center justify-between gap-3"><div><h3 className="font-heading text-lg font-bold">{form.id?'Edytuj ofertę':'Dodaj ofertę'}</h3><p className="text-xs text-muted-foreground">Grafiki są automatycznie skalowane do 512 px (kosmetyki) lub 1600 px (tła) i kompresowane do WebP.</p></div><button onClick={()=>setForm({...blank(),category})} className="min-h-10 rounded-xl bg-secondary px-3 text-sm font-semibold">Wyczyść</button></div>
   <div className="mt-4 grid gap-3 sm:grid-cols-2">
    <label className="text-sm font-semibold">Nazwa<input className={input+' mt-1'} maxLength={80} value={form.name} onChange={e=>set('name',e.target.value)}/></label>
    <label className="text-sm font-semibold">Cena <CurrencyMark type="brawlcoins" className="inline-block size-4 align-text-bottom"/> BC<input className={input+' mt-1'} type="number" min="1" max="100000" value={form.price} onChange={e=>set('price',e.target.value)}/></label>
    <label className="text-sm font-semibold sm:col-span-2">Opis<textarea className={input+' mt-1 min-h-20 py-2'} maxLength={400} value={form.description} onChange={e=>set('description',e.target.value)}/></label>
    <label className="text-sm font-semibold">Kategoria<CustomSelect ariaLabel='Kategoria' className={input+' mt-1'} value={form.category} onChange={v=>set('category',v)} options={cats.map(([value,label])=>({value,label}))} /></label>
    <label className="text-sm font-semibold">Rzadkość<CustomSelect ariaLabel='Rzadkość' className={input+' mt-1'} value={form.rarity} onChange={v=>set('rarity',v)} options={rarities.map(([value,label])=>({value,label}))} /></label>
    <label className="text-sm font-semibold">Typ oferty<CustomSelect ariaLabel='Typ oferty' className={input+' mt-1'} value={form.offerType} onChange={v=>set('offerType',v)} options={offers.map(([value,label])=>({value,label}))} /></label>
    <label className="text-sm font-semibold">Emoji zastępcze<input className={input+' mt-1'} value={form.emoji} maxLength={16} onChange={e=>set('emoji',e.target.value)}/></label>
    {(['daily','weekly','monthly','event'] as const).map(k=><label key={k} className="text-sm font-semibold">Bonus {({daily:'dzienny',weekly:'tygodniowy',monthly:'miesięczny',event:'wydarzenia'} as any)[k]} (%)<input className={input+' mt-1'} type="number" min="0" max="10" value={(form as any)[k]} onChange={e=>set(k,e.target.value)}/></label>)}
    <label className="text-sm font-semibold">Początek oferty<input className={input+' mt-1'} type="datetime-local" value={form.startsAt} onChange={e=>set('startsAt',e.target.value)}/></label>
    <label className="text-sm font-semibold">Koniec oferty<input className={input+' mt-1'} type="datetime-local" value={form.endsAt} onChange={e=>set('endsAt',e.target.value)}/></label>
    <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.featured} onChange={e=>set('featured',e.target.checked)}/> Polecana oferta</label>
    <label className="text-sm font-semibold sm:col-span-2">Grafika (PNG/JPG/WebP)<input className={input+' mt-1 py-2'} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>void upload(e.target.files?.[0])}/></label>
   </div>
   {form.imageUrl&&<div className="mt-3 flex items-center gap-4 rounded-2xl bg-secondary p-3"><img src={form.imageUrl} alt="Podgląd grafiki" className="size-24 rounded-xl object-contain"/><button onClick={()=>set('imageUrl','')} className="text-sm font-semibold text-destructive underline">Usuń grafikę</button></div>}
   <button disabled={busy||!form.name.trim()} onClick={()=>void save()} className="mt-4 min-h-12 w-full rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50">{busy?'Zapisywanie…':'Zapisz ofertę'}</button>
   {notice&&<p role="status" className="mt-3 text-sm">{notice}</p>}
  </Card>
  <Card><h3 className="mb-3 font-heading text-lg font-bold">Oferty w kategorii: {cats.find(x=>x[0]===category)?.[1]}</h3><input className={input+' mb-3'} placeholder="Szukaj ofert po nazwie lub opisie…" value={search} onChange={e=>setSearch(e.target.value)}/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map(item=><article key={item.id} className="rounded-2xl border border-border p-3"><div className="flex items-center gap-3"><div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-secondary text-3xl">{item.image_url?<img src={item.image_url} alt="" className="max-h-14 max-w-14 object-contain"/>:item.emoji}</div><div className="min-w-0 flex-1"><p className="truncate font-bold">{item.name}</p><p className="inline-flex items-center gap-1 text-xs text-muted-foreground">{item.rarity} · <CurrencyMark type="brawlcoins" className="size-3.5"/>{item.price} BC</p></div></div><p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{item.description}</p><p className="mt-2 text-xs text-primary">{Object.entries(item.bonus_config??{}).map(([k,v])=>k+' +'+v+'%').join(' · ')||'Bez bonusu'}</p><div className="mt-3 flex gap-2"><button onClick={()=>edit(item)} className="min-h-10 flex-1 rounded-xl bg-secondary text-sm font-bold">Edytuj</button>{item.active&&<button onClick={()=>void archive(item)} className="min-h-10 rounded-xl border border-destructive/40 px-3 text-sm font-semibold text-destructive">Ukryj</button>}</div></article>)}</div></Card>
 </div>
}
