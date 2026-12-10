'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { fetcher } from './use-api'

type LockConfig={enabled:boolean;imageDataUrl?:string|null;heading?:string;message?:string;endsAt?:string}
function remaining(end:string|undefined,now:number) {
  const ms=Math.max(0,(end?new Date(end).getTime():now)-now)
  const total=Math.floor(ms/1000)
  const days=Math.floor(total/86400),hours=Math.floor(total%86400/3600),minutes=Math.floor(total%3600/60),seconds=total%60
  return [days,hours,minutes,seconds].map(v=>String(v).padStart(2,'0'))
}
export function TesterScreenLock({isTester}:{isTester:boolean}) {
  const {data}=useSWR<LockConfig>(isTester?'/api/screen-lock':null,fetcher,{refreshInterval:15000,revalidateOnFocus:true})
  const [now,setNow]=useState(Date.now())
  useEffect(()=>{if(!isTester||!data?.enabled)return;const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id)},[isTester,data?.enabled])
  useEffect(()=>{
    if(!isTester||!data?.enabled)return
    const previous=document.body.style.overflow
    document.body.style.overflow='hidden'
    const blockEscapeAndTab=(event:KeyboardEvent)=>{if(event.key==='Escape'||event.key==='Tab')event.preventDefault()}
    document.addEventListener('keydown',blockEscapeAndTab,true)
    return()=>{document.body.style.overflow=previous;document.removeEventListener('keydown',blockEscapeAndTab,true)}
  },[isTester,data?.enabled])
  if(!isTester||!data?.enabled)return null
  const parts=remaining(data.endsAt,now)
  return <div role="dialog" aria-modal="true" aria-label="Temporary maintenance screen" className="fixed inset-0 z-[2147483000] flex min-h-dvh items-center justify-center overflow-y-auto bg-[#34383e] px-4 py-8 text-center text-white">
    <section className="my-auto w-full max-w-xl rounded-[28px] border border-white/15 bg-[#555b63] p-5 shadow-[0_24px_80px_rgba(0,0,0,.38)] sm:p-8">
      {data.imageDataUrl&&<img src={data.imageDataUrl} alt="" className="mx-auto mb-6 max-h-56 max-w-full rounded-2xl object-contain"/>}
      <h1 className="font-heading text-2xl font-black tracking-tight sm:text-3xl">{data.heading||'We will be back soon'}</h1>
      <p className="mx-auto mt-3 max-w-lg whitespace-pre-wrap text-sm leading-relaxed text-white/85 sm:text-base">{data.message||''}</p>
      <h2 className="mt-8 text-sm font-bold tracking-wide text-white/90 sm:text-base">Koniec prac za:</h2>
      <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3" aria-label="Countdown: days, hours, minutes, seconds">
        {parts.map((part,i)=><div key={i} className="rounded-2xl border border-white/10 bg-[#41464d] px-1 py-3 shadow-inner sm:py-4"><div className="font-heading text-2xl font-black tabular-nums sm:text-4xl">{part}</div><div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/60 sm:text-xs">{['Dni','Godziny','Minuty','Sekundy'][i]}</div></div>)}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-white/65 sm:text-sm">*Pracę mogą zakończyć się również trochę przed czasem więc warto zaglądać co jakiś czas :)</p>
    </section>
  </div>
}
