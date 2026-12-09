'use client'
import {useEffect,useState} from 'react'
import {usePathname} from 'next/navigation'
import useSWR from 'swr'
import {fetcher,send} from '@/components/use-api'
export function SeasonEndRewards(){
 const pathname=usePathname()
 const {data,mutate}=useSWR(pathname.startsWith('/seasons') ? '/api/seasons/ended' : null,fetcher)
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[note,setNote]=useState('')
 useEffect(()=>{if(data?.rewards?.length&&!done)setOpen(true)},[data,done])
 useEffect(()=>{if(data?.rewards?.length&&!done)setOpen(true)},[pathname])
 if(!open||!data?.season||!data?.rewards?.length)return null
 async function claimAll(){if(busy)return;setBusy(true);const r=await send<any>('/api/seasons/ended','POST',{seasonId:data.season.id});setBusy(false);if(r.ok){setDone(true);setNote('Pomyślnie odebrano '+r.data.claimed+' nagród z sezonu '+r.data.season+'.')}else setNote('Nie udało się odebrać nagród. Spróbuj ponownie.')}
 return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="season-finale-title">
  <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-amber-300/30 bg-gradient-to-br from-[#101a35] via-[#25204b] to-[#0b1930] p-5 text-white shadow-2xl sm:p-7">
   <div className="text-center"><p className="text-xs font-black uppercase tracking-[.25em] text-amber-200">BRAWLDAILY SEASONS</p><h2 id="season-finale-title" className="mt-2 font-heading text-3xl font-black">Finał sezonu {data.season.season_number}</h2><p className="mt-2 text-sm text-white/70">Sezon „{data.season.name}” dobiegł końca. Nie pozwól, aby zdobyte nagrody przepadły.</p></div>
   {!done&&<div className="mt-5 grid gap-2 sm:grid-cols-2">{data.rewards.map((r:any)=><article key={r.level+':'+r.track} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-3"><div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/10">{r.image_url?<img src={r.image_url} alt="" className="size-full object-contain"/>:<span className="px-1 text-[9px] font-black uppercase">{r.type==='brawlcoins'?'BC':r.type}</span>}</div><div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-wider text-amber-200">Poziom {r.level} · {r.track==='premium'?'Premium':'Bezpłatna'}</p><p className="truncate text-sm font-bold">{r.name}</p><p className="text-xs text-white/60">{r.type==='brawlcoins'?'+'+r.amount+' BrawlCoins':r.type}</p></div></article>)}</div>}
   {note&&<p role="status" className="mt-4 rounded-xl bg-emerald-400/15 p-3 text-center text-sm font-bold text-emerald-200">{note}</p>}
   {done?<button onClick={()=>setOpen(false)} className="mt-5 min-h-12 w-full rounded-xl bg-emerald-300 px-5 font-black text-slate-950">Zamknij</button>:<button disabled={busy} onClick={()=>void claimAll()} className="mt-5 min-h-14 w-full rounded-xl bg-gradient-to-r from-amber-300 to-yellow-200 px-5 text-base font-black text-slate-950 shadow-lg disabled:opacity-50">{busy?'Odbieranie nagród…':'Odbierz wszystkie nagrody · '+data.rewards.length}</button>}
   {!done&&<button onClick={()=>setOpen(false)} className="mt-2 min-h-10 w-full rounded-xl border border-white/15 px-4 text-sm font-semibold text-white/70">Odbiorę później</button>}
  </section>
 </div>
}
