'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import { ImagePlus, Save, Shield, ShieldOff, Trash2 } from 'lucide-react'
import { Card } from './ui-bits'
import { fetcher, send } from './use-api'

type Config = { enabled:boolean; image_data_url:string|null; heading:string; message:string; ends_at:string }
const field = 'mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm'
function localDateValue(value?:string) {
  const d = value ? new Date(value) : new Date(Date.now()+86400000)
  const local = new Date(d.getTime()-d.getTimezoneOffset()*60000)
  return local.toISOString().slice(0,16)
}
export function ScreenLockAdmin() {
  const {data,mutate,isLoading} = useSWR<{config:Config}>('/api/admin/screen-lock',fetcher)
  const [enabled,setEnabled] = useState(false)
  const [image,setImage] = useState<string|null>(null)
  const [heading,setHeading] = useState('Wrócimy wkrótce')
  const [message,setMessage] = useState('Aplikacja jest obecnie aktualizowana.')
  const [endsAt,setEndsAt] = useState(localDateValue())
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  useEffect(()=>{
    if(!data?.config)return
    setEnabled(data.config.enabled)
    setImage(data.config.image_data_url)
    setHeading(data.config.heading)
    setMessage(data.config.message)
    setEndsAt(localDateValue(data.config.ends_at))
  },[data])
  const previewEnd = useMemo(()=>new Date(endsAt).toLocaleString(),[endsAt])
  function chooseImage(file?:File) {
    if(!file)return
    if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)){setNotice('Wybierz obraz PNG, JPG, WebP lub GIF.');return}
    if(file.size>1_800_000){setNotice('Obraz jest za duży. Maksymalny rozmiar: 1,8 MB.');return}
    const reader=new FileReader()
    reader.onload=()=>{setImage(String(reader.result));setNotice('Grafika gotowa. Zapisz zmiany, aby ją opublikować.')}
    reader.onerror=()=>setNotice('Nie udało się odczytać grafiki.')
    reader.readAsDataURL(file)
  }
  async function save(nextEnabled=enabled) {
    setBusy(true);setNotice('')
    const result=await send('/api/admin/screen-lock','POST',{enabled:nextEnabled,imageDataUrl:image,heading,message,endsAt:new Date(endsAt).toISOString()})
    setBusy(false)
    setNotice(result.ok?(nextEnabled?'Blokada została włączona dla kont testowych.':'Ustawienia blokady ekranu zostały zapisane.'):`Nie udało się zapisać ustawień: ${result.data?.error??result.status}`)
    if(result.ok)await mutate()
  }
  if(isLoading)return <Card><p className="text-sm text-muted-foreground">Wczytywanie ustawień blokady ekranu…</p></Card>
  return <div className="flex flex-col gap-4">
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="flex items-center gap-2 font-heading text-xl font-bold"><Shield className="size-5"/>Blokada ekranu kont testowych</h2><p className="mt-1 text-sm text-muted-foreground">Ten ekran jest wyświetlany wyłącznie na kontach z rolą testera. Konta administratorów i zwykłych użytkowników nie są objęte blokadą.</p></div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${enabled?'bg-emerald-500/15 text-emerald-500':'bg-secondary text-muted-foreground'}`}>{enabled?'WŁĄCZONA':'WYŁĄCZONA'}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy||enabled} onClick={()=>void save(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50"><Shield size={17}/>Włącz blokadę</button>
        <button type="button" disabled={busy||!enabled} onClick={()=>void save(false)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-secondary px-4 font-bold disabled:opacity-50"><ShieldOff size={17}/>Wyłącz blokadę</button>
      </div>
    </Card>
    <Card>
      <h3 className="font-heading text-lg font-bold">Zawartość ekranu</h3>
      <div className="mt-3 grid gap-4">
        <label className="text-sm font-semibold">Grafika / ilustracja
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {image?<img src={image} alt="Podgląd blokady ekranu" className="size-28 rounded-xl border border-border bg-secondary object-contain"/>:<div className="flex size-28 items-center justify-center rounded-xl border border-dashed border-border bg-secondary text-muted-foreground"><ImagePlus/></div>}
            <div className="flex flex-col gap-2"><label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-3 text-sm font-bold"><ImagePlus size={16}/>Wybierz grafikę<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{chooseImage(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{image&&<button type="button" onClick={()=>setImage(null)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-destructive"><Trash2 size={15}/>Usuń grafikę</button>}</div>
          </div>
        </label>
        <label className="text-sm font-semibold">Główny nagłówek<input maxLength={140} value={heading} onChange={e=>setHeading(e.target.value)} className={field}/></label>
        <label className="text-sm font-semibold">Dodatkowa wiadomość<textarea maxLength={1200} rows={3} value={message} onChange={e=>setMessage(e.target.value)} className={`${field} h-auto py-3`}/></label>
        <label className="text-sm font-semibold">Data i godzina zakończenia<input type="datetime-local" value={endsAt} onChange={e=>setEndsAt(e.target.value)} className={field}/><span className="mt-1 block text-xs font-normal text-muted-foreground">Podgląd: {previewEnd}</span></label>
        <button type="button" disabled={busy||!heading.trim()||!message.trim()||!endsAt} onClick={()=>void save()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50"><Save size={17}/>{busy?'Zapisywanie…':'Zapisz ustawienia'}</button>
        {notice&&<p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      </div>
    </Card>
    <p className="text-xs text-muted-foreground">Blokada nie usuwa ani nie zmienia danych stron i kont. Jej wyłączenie natychmiast przywraca testerom normalny dostęp.</p>
  </div>
}
