'use client'
import {useMemo,useState} from 'react'
import useSWR from 'swr'
import {Card} from './ui-bits'
import {fetcher,send} from './use-api'

// IDs below are seeded as reward-only items and can be renamed or re-skinned here.
const exclusiveCosmetics=[{id:'pin-bd-starlight',name:'Pin: Blask Starr',emoji:'🌟'},{id:'spray-bd-nebula',name:'Spray: Mgławica',emoji:'🌌'},{id:'icon-bd-guardian',name:'Ikona: Strażnik',emoji:'🛡️'},{id:'title-bd-dropmaster',name:'Tytuł: Mistrz Dropów',emoji:'🏅'},{id:'theme-bd-cosmic',name:'Tło: Kosmiczny Błysk',emoji:'✨'}]

export function RewardsAdmin(){
 const {data,mutate}=useSWR<any>('/api/admin/rewards',fetcher)
 const {data:art,mutate:mutateArt}=useSWR<any>('/api/admin/reward-assets',fetcher)
 const [raw,setRaw]=useState('')
 const [note,setNote]=useState('')
 const [busy,setBusy]=useState(false)
 const [itemId,setItemId]=useState('brawl-daily-drop')
 const [emoji,setEmoji]=useState('⭐')
 const [label,setLabel]=useState('')
 const [image,setImage]=useState('')
 const [fileName,setFileName]=useState('')
 const current=useMemo(()=>data?.config??null,[data])
 const value=raw|| (current?JSON.stringify(current,null,2):'')
 async function saveConfig(){
  let config:any
  try{config=JSON.parse(value)}catch{setNote('Konfiguracja nie jest poprawnym JSON-em.');return}
  setBusy(true);const r=await send('/api/admin/rewards','POST',{config});setNote(r.ok?'Konfiguracja nagród zapisana.':`Błąd konfiguracji: ${r.data?.error??r.status}`);if(r.ok){setRaw('');await mutate()}setBusy(false)
 }
 function chooseFile(file?:File){
  if(!file)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>950*1024){setNote('Wybierz PNG, JPG lub WebP do 950 KB.');return}
  const reader=new FileReader()
  reader.onload=()=>{if(typeof reader.result==='string'){setImage(reader.result);setFileName(file.name)}}
  reader.onerror=()=>setNote('Nie udało się odczytać grafiki.')
  reader.readAsDataURL(file)
 }
 async function saveArt(){
  if(!image||!itemId.trim())return
  setBusy(true);const r=await send('/api/admin/reward-assets','POST',{itemId,emoji,label,dataUrl:image});setNote(r.ok?'Grafika przedmiotu została zapisana.':`Błąd grafiki: ${r.data?.error??r.status}`);if(r.ok){setImage('');setFileName('');await mutateArt()}setBusy(false)
 }
 async function saveLabel(){
  if(!itemId.trim())return
  setBusy(true);const r=await send('/api/admin/reward-assets','POST',{itemId,emoji,label});setNote(r.ok?'Nazwa przedmiotu została zapisana.':`Błąd nazwy: ${r.data?.error??r.status}`);if(r.ok)await mutateArt();setBusy(false)
 }
 async function resetArt(){
  setBusy(true);const r=await send('/api/admin/reward-assets','POST',{itemId,emoji,label,dataUrl:null});setNote(r.ok?'Przywrócono emoji zastępcze.':`Błąd: ${r.data?.error??r.status}`);if(r.ok)await mutateArt();setBusy(false)
 }
 if(!data)return <p className="text-sm text-muted-foreground">Ładowanie konfiguracji nagród…</p>
 return <div className="space-y-4">
  <Card><h2 className="font-heading text-lg font-bold">Konfiguracja systemu nagród</h2><p className="mt-1 text-sm text-muted-foreground">Edytuj pule, kalendarz, Lucky Day, serię, łańcuch misji, Weekend Chest, progi BrawlCoins i ofertę BrawlCoin Vault. Konfiguracja jest walidowana po stronie serwera. Kwoty BrawlCoins z nagród podlegają istniejącemu dziennemu limitowi 800 BC. Typy nagród: bc, keys, fragments, box oraz item (itemId musi wskazywać aktywny przedmiot Marketu). Wagi dropPool i boxPool określają procentowe szanse; kalendarz przyjmuje 30 pozycji; Lucky Day używa numerów dni tygodnia 0–6; weekend.rewards może zawierać kilka nagród.</p>
   <textarea aria-label="Konfiguracja nagród JSON" value={value} onChange={e=>setRaw(e.target.value)} rows={22} spellCheck={false} className="mt-3 w-full rounded-xl border border-input bg-background p-3 font-mono text-xs"/>
   <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy||!value} onClick={()=>void saveConfig()} className="min-h-11 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50">{busy?'Zapisywanie…':'Zapisz konfigurację'}</button><button disabled={busy} onClick={()=>setRaw('')} className="min-h-11 rounded-xl border border-border px-4 font-semibold">Przywróć podgląd zapisanej</button></div>
  </Card>
  <Card><h2 className="font-heading text-lg font-bold">Grafiki nowych przedmiotów</h2><p className="mt-1 text-sm text-muted-foreground">Grafika jest przypisana do stałego identyfikatora, niezależnie od nazwy. Brak pliku oznacza emoji zastępcze.</p>
   <div className="flex flex-wrap gap-2">{exclusiveCosmetics.map(x=><button key={x.id} type="button" onClick={()=>{setItemId(x.id);setLabel(x.name);setEmoji(x.emoji)}} className={`min-h-9 rounded-xl border px-3 text-xs font-semibold ${itemId===x.id?'border-primary bg-primary/10':'border-border bg-secondary/50'}`}>{x.emoji} {x.name}</button>)}</div>
   <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">ID przedmiotu<input value={itemId} onChange={e=>setItemId(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3"/></label><label className="text-sm font-semibold">Nazwa wyświetlana<input value={label} onChange={e=>setLabel(e.target.value)} maxLength={80} placeholder="Nazwa kosmetyku (opcjonalnie)" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3"/></label><label className="text-sm font-semibold">Emoji zastępcze<input value={emoji} onChange={e=>setEmoji(e.target.value)} maxLength={16} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3"/></label></div>
   <div className="mt-3 flex flex-wrap items-center gap-2"><label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-secondary px-4 text-sm font-bold">Wybierz grafikę<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={e=>{chooseFile(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{fileName&&<span className="text-xs text-muted-foreground">{fileName}</span>}{image&&<img src={image} alt="Podgląd grafiki" className="size-12 rounded-lg border object-contain"/>}<button disabled={busy||!image||!itemId.trim()} onClick={()=>void saveArt()} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-40">Zapisz grafikę</button><button disabled={busy||!itemId.trim()} onClick={()=>void saveLabel()} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-40">Zapisz nazwę</button><button disabled={busy||!itemId.trim()} onClick={()=>void resetArt()} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold">Przywróć emoji</button></div>
   <div className="mt-4 space-y-2">{(art?.items??[]).map((x:any)=><div key={x.item_id} className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 p-3 text-sm"><span className="min-w-0"><span className="block font-semibold">{x.display_name||x.item_id}</span><span className="font-mono text-xs text-muted-foreground">{x.item_id}</span></span><span>{x.image_data_url?<img src={x.image_data_url} alt="" className="size-8 object-contain"/>:x.emoji}</span></div>)}</div>
  </Card>
  <p role="status" className="text-sm text-accent">{note}</p>
 </div>
}
