'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Card } from './ui-bits'
import { CustomSelect } from './custom-select'
import { fetcher } from './use-api'

type AssetItem = { key: string; brawlerId: number; brawlerName: string; type: 'brawler'|'gadget'|'gear'|'star_power'|'hypercharge'; label: string; emoji: string; imageDataUrl: string|null }
type Data = { brawlers: {id:number;name:string}[]; items: AssetItem[] }
const labels: Record<AssetItem['type'],string> = { brawler:'Zadymiarz', gadget:'Gadżet', gear:'Wyposażenie', star_power:'Gwiezdna moc', hypercharge:'Hiperdoładowanie' }
const input = 'min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm'

export function BrawlersAdminPanel() {
  const [brawlerId,setBrawlerId] = useState('')
  const {data,mutate,error} = useSWR<Data>(brawlerId ? '/api/admin/brawlers?brawlerId='+brawlerId : '/api/admin/brawlers',fetcher)
  const [selectedKey,setSelectedKey] = useState('')
  const [emoji,setEmoji] = useState('')
  const [label,setLabel] = useState('')
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const items = data?.items ?? []
  const brawlers = data?.brawlers ?? []
  const activeId = brawlerId || String(brawlers[0]?.id ?? '')
  const currentItems = useMemo(()=>items.filter(x=>String(x.brawlerId)===activeId),[items,activeId])
  const selected = currentItems.find(x=>x.key===selectedKey) ?? currentItems[0]

  function choose(item:AssetItem) { setSelectedKey(item.key);setEmoji(item.emoji);setLabel(item.type==='hypercharge' ? (item.label==='Hiperdoładowanie'?'':item.label) : item.label);setNotice('') }
  async function save(imageDataUrl?:string|null) {
    if(!selected||busy)return
    setBusy(true);setNotice('')
    try {
      const r=await fetch('/api/admin/brawlers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assetKey:selected.key,emoji,label,imageDataUrl:imageDataUrl===undefined?selected.imageDataUrl:imageDataUrl})})
      const j=await r.json()
      if(!r.ok){setNotice('Nie udało się zapisać: '+(j.error??r.status));return}
      setNotice('Wygląd zapisany. Zmiany są już widoczne na karcie zadymiarza.')
      await mutate()
    } catch { setNotice('Błąd połączenia podczas zapisywania.') }
    finally { setBusy(false) }
  }
  async function upload(file?:File) {
    if(!file)return
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>950*1024){setNotice('Wybierz PNG, JPG lub WebP do 950 KB.');return}
    const reader=new FileReader()
    reader.onload=()=>{void save(typeof reader.result==='string'?reader.result:null)}
    reader.onerror=()=>setNotice('Nie udało się odczytać pliku.')
    reader.readAsDataURL(file)
  }
  if(error)return <p role="alert" className="text-sm text-destructive">Nie udało się wczytać katalogu zadymiarzy.</p>
  if(!data)return <p role="status" className="text-sm text-muted-foreground">Ładowanie katalogu zadymiarzy…</p>
  if(!brawlers.length)return <Card>Brak danych katalogu zadymiarzy. Spróbuj ponownie później.</Card>
  return <div className="flex flex-col gap-3">
    <Card>
      <h2 className="font-heading text-lg font-bold">Wygląd zadymiarzy i dodatków</h2>
      <p className="mt-1 text-sm text-muted-foreground">Wybierz zadymiarza, a następnie ustaw osobną grafikę dla niego, gadżetów, wyposażenia, gwiezdnych mocy i hiperdoładowania. Na start używane są emoji.</p>
      <label className="mt-4 block text-sm font-semibold">Zadymiarz<CustomSelect ariaLabel='Zadymiarz' className={input+' mt-1'} value={activeId} onChange={value=>{setBrawlerId(value);setSelectedKey('');setEmoji('');setLabel('')}} options={brawlers.map(b=>({value:String(b.id),label:b.name}))} /></label>
    </Card>
    <div className="grid gap-3 sm:grid-cols-2">
      {currentItems.map(item=><button type="button" key={item.key} onClick={()=>choose(item)} className={'flex min-h-20 items-center gap-3 rounded-2xl border p-3 text-left '+((selected?.key??'')===item.key?'border-primary bg-primary/10':'border-border bg-card')}>
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-3xl">{item.imageDataUrl?<img src={item.imageDataUrl} alt="" className="size-full object-contain"/>:item.emoji}</span>
        <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{labels[item.type]}</span><span className="block truncate font-semibold">{item.label}</span></span>
        <span className="text-xs text-muted-foreground">{item.imageDataUrl?'Grafika':'Emoji'}</span>
      </button>)}
    </div>
    {selected&&<Card>
      <div className="flex items-center gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary text-5xl">{selected.imageDataUrl?<img src={selected.imageDataUrl} alt={selected.label} className="size-full object-contain"/>:emoji||selected.emoji}</div>
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-primary">{labels[selected.type]}</p><h3 className="font-heading text-lg font-bold">{selected.label}</h3><p className="text-xs text-muted-foreground">{selected.brawlerName}</p></div>
      </div>
      {selected.type==='hypercharge'&&<label className="mt-4 block text-sm font-semibold">Nazwa hiperdoładowania<input className={input+' mt-1'} maxLength={80} value={label} onChange={e=>setLabel(e.target.value)} placeholder="Hiperdoładowanie"/></label>}
      <label className="mt-3 block text-sm font-semibold">Emoji zastępcze<input className={input+' mt-1'} maxLength={16} value={emoji} onChange={e=>setEmoji(e.target.value)} /></label>
      <div className="mt-4 flex flex-wrap gap-2">
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground">{busy?'Zapisywanie…':'Wgraj grafikę'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={e=>{void upload(e.target.files?.[0]);e.currentTarget.value=''}}/></label>
        <button type="button" disabled={busy} onClick={()=>void save(null)} className="min-h-11 rounded-xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40">Użyj emoji</button>
        <button type="button" disabled={busy} onClick={()=>void save()} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-40">Zapisz ustawienia</button>
      </div>
      <p role="status" className="mt-3 text-sm text-accent">{notice}</p>
      <p className="mt-1 text-xs text-muted-foreground">PNG, JPG lub WebP do 950 KB. Obraz jest przechowywany centralnie, bez zmieniania danych kont użytkowników.</p>
    </Card>}
  </div>
}
