'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { authClient } from '@/lib/auth-client'
import { fetcher } from './use-api'

export type LockConfig={enabled:boolean;imageDataUrl?:string|null;heading?:string;message?:string;endsAt?:string}
type DeviceSession={session:{token:string};user:{id:string;name:string;email:string}}
function remaining(end:string|undefined,now:number) {
  const ms=Math.max(0,(end?new Date(end).getTime():now)-now)
  const total=Math.floor(ms/1000)
  const days=Math.floor(total/86400),hours=Math.floor(total%86400/3600),minutes=Math.floor(total%3600/60),seconds=total%60
  return [days,hours,minutes,seconds].map(v=>String(v).padStart(2,'0'))
}
function AdminAccountSwitch() {
  const [adminSessions,setAdminSessions]=useState<DeviceSession[]>([])
  const [open,setOpen]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    let cancelled=false
    async function detect(){
      try{
        const [listed,current]=await Promise.all([authClient.multiSession.listDeviceSessions(),authClient.getSession()])
        const sessions=Array.isArray(listed.data)?[...(listed.data as DeviceSession[])]:[]
        const currentUser=current.data?.user
        const currentToken=current.data?.session?.token
        if(currentUser&&currentToken&&!sessions.some(item=>item.session.token===currentToken)){
          sessions.unshift({session:{token:currentToken},user:{id:currentUser.id,name:currentUser.name,email:currentUser.email}})
        }
        const response=await fetch('/api/admin/available-session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',cache:'no-store',body:JSON.stringify({emails:sessions.map(item=>item.user.email)})})
        if(!response.ok)return
        const result=await response.json() as {adminEmails?:string[]}
        const allowed=new Set((result.adminEmails??[]).map(email=>email.toLowerCase()))
        if(!cancelled)setAdminSessions(sessions.filter(item=>allowed.has(item.user.email.toLowerCase())))
      }catch{if(!cancelled)setError('Nie udało się sprawdzić zapisanych kont.')}
    }
    void detect()
    return()=>{cancelled=true}
  },[])
  if(!adminSessions.length)return null
  async function switchTo(token:string){
    setBusy(true);setError('')
    const result=await authClient.multiSession.setActive({sessionToken:token})
    setBusy(false)
    if(result.error){setError('Nie udało się przełączyć konta. Spróbuj ponownie.');return}
    window.location.reload()
  }
  return <div className="mt-6 border-t border-white/15 pt-5">
    <button type="button" disabled={busy} onClick={()=>setOpen(value=>!value)} className="min-h-12 w-full rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-bold text-white transition-colors hover:bg-white/15 disabled:opacity-50">
      {busy?'Przełączanie…':'Przełącz na konto administratora'}
    </button>
    {open&&<div className="mt-2 grid gap-2">{adminSessions.map(item=><button key={item.session.token} type="button" disabled={busy} onClick={()=>void switchTo(item.session.token)} className="rounded-xl bg-[#41464d] px-4 py-3 text-left text-sm font-semibold text-white hover:bg-[#4b5159] disabled:opacity-50">{item.user.name}<span className="mt-0.5 block text-xs font-normal text-white/65">{item.user.email}</span></button>)}</div>}
    {error&&<p role="alert" className="mt-2 text-xs text-red-200">{error}</p>}
  </div>
}
export function TesterScreenLock({isTester,isAdmin,initialConfig}:{isTester:boolean;isAdmin:boolean;initialConfig:LockConfig|null}) {
  const {data}=useSWR<LockConfig>(isTester?'/api/screen-lock':null,fetcher,{fallbackData:initialConfig??undefined,refreshInterval:15000,revalidateOnFocus:true,revalidateOnMount:false})
  const [now,setNow]=useState(Date.now())
  useEffect(()=>{if(!isTester||!data?.enabled)return;const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id)},[isTester,data?.enabled])
  useEffect(()=>{
    if(!isTester||!data?.enabled)return
    const previous=document.body.style.overflow
    const previousOverscroll=document.body.style.overscrollBehavior
    const previousTouch=document.body.style.touchAction
    const prevent=(event:Event)=>event.preventDefault()
    const blockKeys=(event:KeyboardEvent)=>{if(['Escape','Tab','ArrowUp','ArrowDown','PageUp','PageDown',' '].includes(event.key))event.preventDefault()}
    document.body.style.overflow='hidden'
    document.body.style.overscrollBehavior='none'
    document.body.style.touchAction='none'
    document.addEventListener('touchmove',prevent,{passive:false})
    document.addEventListener('wheel',prevent,{passive:false})
    document.addEventListener('keydown',blockKeys,true)
    return()=>{
      document.body.style.overflow=previous
      document.body.style.overscrollBehavior=previousOverscroll
      document.body.style.touchAction=previousTouch
      document.removeEventListener('touchmove',prevent)
      document.removeEventListener('wheel',prevent)
      document.removeEventListener('keydown',blockKeys,true)
    }
  },[isTester,data?.enabled])
  if(!isTester||isAdmin||!data?.enabled)return null
  const parts=remaining(data.endsAt,now)
  return <div role="dialog" aria-modal="true" aria-label="Ekran blokady" className="fixed inset-0 z-[2147483000] flex h-dvh w-full touch-none select-none items-center justify-center overflow-hidden overscroll-none bg-[#34383e] px-4 py-5 text-center text-white">
    <section className="w-full max-w-xl overflow-hidden rounded-[28px] border border-white/15 bg-[#555b63] p-5 shadow-[0_24px_80px_rgba(0,0,0,.38)] sm:p-8">
      {data.imageDataUrl&&<img src={data.imageDataUrl} alt="" draggable={false} className="mx-auto mb-6 max-h-56 max-w-full rounded-2xl object-contain"/>}
      <h1 className="font-heading text-2xl font-black tracking-tight sm:text-3xl">{data.heading||'Wrócimy wkrótce'}</h1>
      <p className="mx-auto mt-3 max-w-lg whitespace-pre-wrap text-sm leading-relaxed text-white/85 sm:text-base">{data.message||''}</p>
      <h2 className="mt-8 text-sm font-bold tracking-wide text-white/90 sm:text-base">Koniec prac za:</h2>
      <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3" aria-label="Odliczanie: dni, godziny, minuty, sekundy">
        {parts.map((part,i)=><div key={i} className="rounded-2xl border border-white/10 bg-[#41464d] px-1 py-3 shadow-inner sm:py-4"><div className="font-heading text-2xl font-black tabular-nums sm:text-4xl">{part}</div><div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/60 sm:text-xs">{['Dni','Godziny','Minuty','Sekundy'][i]}</div></div>)}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-white/65 sm:text-sm">*Pracę mogą zakończyć się również trochę przed czasem więc warto zaglądać co jakiś czas :)</p>
      <AdminAccountSwitch/>
    </section>
  </div>
}
