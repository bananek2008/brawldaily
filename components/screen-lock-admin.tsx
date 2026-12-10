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
  const [heading,setHeading] = useState('We will be back soon')
  const [message,setMessage] = useState('The application is currently being updated.')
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
    if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)){setNotice('Choose a PNG, JPG, WEBP or GIF image.');return}
    if(file.size>1_800_000){setNotice('Image is too large. Maximum size: 1.8 MB.');return}
    const reader=new FileReader()
    reader.onload=()=>{setImage(String(reader.result));setNotice('Image ready. Save changes to publish it.')}
    reader.onerror=()=>setNotice('Could not read the image.')
    reader.readAsDataURL(file)
  }
  async function save(nextEnabled=enabled) {
    setBusy(true);setNotice('')
    const result=await send('/api/admin/screen-lock','POST',{enabled:nextEnabled,imageDataUrl:image,heading,message,endsAt:new Date(endsAt).toISOString()})
    setBusy(false)
    setNotice(result.ok?(nextEnabled?'Screen lock enabled for tester accounts.':'Screen lock settings saved.'):`Could not save settings: ${result.data?.error??result.status}`)
    if(result.ok)await mutate()
  }
  if(isLoading)return <Card><p className="text-sm text-muted-foreground">Loading screen lock settings…</p></Card>
  return <div className="flex flex-col gap-4">
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="flex items-center gap-2 font-heading text-xl font-bold"><Shield className="size-5"/>Tester screen lock</h2><p className="mt-1 text-sm text-muted-foreground">This screen is displayed only to accounts assigned the Tester role. Administrator accounts and regular users are unaffected.</p></div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${enabled?'bg-emerald-500/15 text-emerald-500':'bg-secondary text-muted-foreground'}`}>{enabled?'ENABLED':'DISABLED'}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy||enabled} onClick={()=>void save(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50"><Shield size={17}/>Enable lock</button>
        <button type="button" disabled={busy||!enabled} onClick={()=>void save(false)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-secondary px-4 font-bold disabled:opacity-50"><ShieldOff size={17}/>Disable lock</button>
      </div>
    </Card>
    <Card>
      <h3 className="font-heading text-lg font-bold">Screen content</h3>
      <div className="mt-3 grid gap-4">
        <label className="text-sm font-semibold">Image / illustration
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {image?<img src={image} alt="Screen lock preview" className="size-28 rounded-xl border border-border bg-secondary object-contain"/>:<div className="flex size-28 items-center justify-center rounded-xl border border-dashed border-border bg-secondary text-muted-foreground"><ImagePlus/></div>}
            <div className="flex flex-col gap-2"><label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-3 text-sm font-bold"><ImagePlus size={16}/>Choose image<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{chooseImage(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{image&&<button type="button" onClick={()=>setImage(null)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-destructive"><Trash2 size={15}/>Remove image</button>}</div>
          </div>
        </label>
        <label className="text-sm font-semibold">Main heading<input maxLength={140} value={heading} onChange={e=>setHeading(e.target.value)} className={field}/></label>
        <label className="text-sm font-semibold">Additional message<textarea maxLength={1200} rows={3} value={message} onChange={e=>setMessage(e.target.value)} className={`${field} h-auto py-3`}/></label>
        <label className="text-sm font-semibold">End date and time<input type="datetime-local" value={endsAt} onChange={e=>setEndsAt(e.target.value)} className={field}/><span className="mt-1 block text-xs font-normal text-muted-foreground">Preview: {previewEnd}</span></label>
        <button type="button" disabled={busy||!heading.trim()||!message.trim()||!endsAt} onClick={()=>void save()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50"><Save size={17}/>{busy?'Saving…':'Save settings'}</button>
        {notice&&<p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      </div>
    </Card>
    <p className="text-xs text-muted-foreground">The lock does not delete or modify any page or account data. Disabling it immediately restores normal access for testers.</p>
  </div>
}
