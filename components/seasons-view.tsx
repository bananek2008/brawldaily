'use client'
import useSWR from 'swr'
import { useState } from 'react'
import { fetcher, send } from '@/components/use-api'
import Link from 'next/link'
import { SeasonsTasks } from '@/components/seasons-tasks'

type Reward={type:string;name:string;amount?:number;rarity?:string;image_url?:string|null;description?:string}
type Level={level:number;xp_required:number;free_reward:Reward;premium_reward:Reward;freeClaimed:boolean;premiumClaimed:boolean}
function dateLabel(value:string){return new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Warsaw'}).format(new Date(value))}
function countdown(end:string){const d=new Date(end).getTime()-Date.now();if(d<=0)return 'Sezon zakończony';const days=Math.floor(d/86400000),h=Math.floor(d%86400000/3600000),m=Math.floor(d%3600000/60000);return `${days} d ${h} godz. ${m} min`}
export function SeasonsView(){
 const {data,mutate,isLoading}=useSWR('/api/seasons',fetcher,{refreshInterval:60000})
 const [note,setNote]=useState('')
 const [busy,setBusy]=useState(false)
 const s=data?.season
 async function action(url:string,body?:unknown){
  setBusy(true);const r=await send<any>(url,'POST',body);setBusy(false)
  setNote(r.ok?'Operacja zakończona.':({insufficient_bc:'Za mało BrawlCoins.',already_premium:'Premium jest już aktywne.',level_locked:'Ten poziom jest jeszcze zablokowany.',premium_required:'Wymagane Premium.',already_claimed:'Ta nagroda została już odebrana.'} as Record<string,string>)[r.data.error]??'Nie udało się wykonać operacji.')
  if(r.ok)await mutate()
 }
 if(isLoading)return <p className="text-sm text-muted-foreground">Ładowanie sezonu…</p>
 if(!s)return <section className="rounded-3xl border border-border bg-card p-8"><h1 className="font-heading text-3xl font-bold">BrawlDaily Seasons</h1><p className="mt-2 text-muted-foreground">Obecnie nie ma opublikowanego sezonu.</p></section>
 const claimedXp=Number(s.xp),level=Number(s.level),premium=!!s.premium
 return <div className="flex flex-col gap-5">
  <section className="relative overflow-hidden rounded-[2rem] border border-violet-400/30 bg-gradient-to-br from-[#101b36] via-[#30205b] to-[#071b35] p-5 sm:p-8" style={s.season.banner_url?{backgroundImage:'linear-gradient(120deg,rgba(8,13,31,.94),rgba(22,16,55,.72)),url('+JSON.stringify(s.season.banner_url)+')',backgroundSize:'cover',backgroundPosition:'center'}:undefined}>
   <div className="absolute -right-12 -top-20 size-64 rounded-full bg-fuchsia-500/20 blur-3xl"/>
   <div className="relative">
    <p className="text-xs font-black uppercase tracking-[.25em] text-violet-200">BRAWLDAILY SEASONS · SEZON {s.season.season_number}</p>
    <h1 className="mt-2 font-heading text-4xl font-bold sm:text-5xl">{s.season.name}</h1>
    <p className="mt-2 max-w-xl text-sm text-violet-100/80">{s.season.subtitle}</p><p className="mt-2 text-xs text-violet-100/65">{dateLabel(s.season.starts_at)} – {dateLabel(new Date(new Date(s.season.ends_at).getTime()-60000).toISOString())} · czas polski</p>
    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
     <div className="rounded-2xl bg-black/25 p-3"><p className="text-xs text-violet-100/70">Twój poziom</p><p className="text-2xl font-bold">{level}/35</p></div>
     <div className="rounded-2xl bg-black/25 p-3"><p className="text-xs text-violet-100/70">Season XP</p><p className="text-2xl font-bold">{claimedXp.toLocaleString('pl-PL')}</p></div>
     <div className="rounded-2xl bg-black/25 p-3"><p className="text-xs text-violet-100/70">Do końca</p><p className="text-lg font-bold">{countdown(s.season.ends_at)}</p></div>
     <div className="rounded-2xl bg-black/25 p-3"><p className="text-xs text-violet-100/70">Przepustka</p><p className="text-lg font-bold">{premium?'PREMIUM':'BEZPŁATNA'}</p></div>
    </div>
    <div className="mt-4 h-3 overflow-hidden rounded-full bg-black/40"><div className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-fuchsia-400 transition-all duration-700" style={{width:`${s.nextXp===null?100:Math.min(100,Math.max(0,(claimedXp-Number(s.currentXp))/Math.max(1,Number(s.nextXp)-Number(s.currentXp))*100))}%`}}/></div>
    {!premium&&<button disabled={busy} onClick={()=>void action('/api/seasons/premium')} className="mt-5 min-h-12 rounded-2xl bg-amber-300 px-5 font-extrabold text-slate-950 disabled:opacity-50">Kup Premium · {s.season.premium_price.toLocaleString('pl-PL')} BC</button>}
    {premium&&<p className="mt-4 inline-flex rounded-xl bg-emerald-400/15 px-3 py-2 text-sm font-bold text-emerald-200">✓ Premium odblokowane na ten sezon</p>}
    <p role="status" className="mt-2 text-sm text-violet-100">{note}</p>
   </div>
  </section>
  <div className="flex items-center justify-between gap-3"><div><h2 className="font-heading text-2xl font-bold">Droga sezonowa</h2><p className="text-sm text-muted-foreground">35 poziomów · dwie ścieżki nagród</p></div><span className="rounded-xl bg-secondary px-3 py-2 text-sm font-bold">{level}/35</span></div>
  <div className="relative flex flex-col gap-3">
   <div className="absolute bottom-8 left-[22px] top-8 w-1 rounded-full bg-gradient-to-b from-violet-400 via-cyan-400 to-amber-300 sm:left-1/2"/>
   {(s.levels as Level[]).map((l,i)=>{
    const unlocked=claimedXp>=Number(l.xp_required),active=level===l.level
    return <article key={l.level} className={`relative grid grid-cols-[44px_1fr] gap-3 sm:grid-cols-[1fr_54px_1fr] ${active?'scale-[1.01]':''}`}>
     <div className="z-10 flex items-start justify-center pt-4 sm:col-start-2"><span className={`flex size-11 items-center justify-center rounded-2xl border-2 text-sm font-black shadow-lg ${active?'border-amber-300 bg-amber-300 text-slate-950':unlocked?'border-emerald-400 bg-emerald-500 text-white':'border-border bg-card text-muted-foreground'}`}>{l.level}</span></div>
     <div className="col-start-2 grid gap-2 sm:col-start-1 sm:row-start-1 sm:grid-cols-2 sm:gap-3 sm:contents">
      <div className={`rounded-2xl border p-3 ${unlocked?'border-emerald-400/40 bg-emerald-500/5':'border-border bg-card'} sm:col-start-1 sm:row-start-1`}>
       <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">Bezpłatna</p><div className="mt-2 flex items-center gap-2"><div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary">{l.free_reward.image_url?<img src={l.free_reward.image_url} alt="" className="size-full object-contain"/>:<span className="text-[9px] font-black uppercase">{l.free_reward.type}</span>}</div><p className="text-sm font-bold">{l.free_reward.name}</p></div><p className="mt-1 text-xs text-muted-foreground">{l.free_reward.type==='brawlcoins'? `+ ${l.free_reward.amount} BC`:l.free_reward.type}</p>
       <button disabled={!unlocked||l.freeClaimed||busy} onClick={()=>void action('/api/seasons/rewards/claim',{level:l.level,track:'free'})} className="mt-2 min-h-10 w-full rounded-xl bg-secondary px-3 text-xs font-bold disabled:opacity-40">{l.freeClaimed?'Odebrano':unlocked?'Odbierz':'Zablokowana'}</button>
      </div>
      <div className={`rounded-2xl border p-3 ${unlocked&&premium?'border-amber-300/50 bg-amber-400/5':'border-violet-400/20 bg-card'} sm:col-start-3 sm:row-start-1`}>
       <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">Premium</p><div className="mt-2 flex items-center gap-2"><div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary">{l.premium_reward.image_url?<img src={l.premium_reward.image_url} alt="" className="size-full object-contain"/>:<span className="text-[9px] font-black uppercase">{l.premium_reward.type}</span>}</div><p className="text-sm font-bold">{l.premium_reward.name}</p></div><p className="mt-1 text-xs text-muted-foreground">{l.premium_reward.type==='brawlcoins'? `+ ${l.premium_reward.amount} BC`:l.premium_reward.type}</p>
       <button disabled={!unlocked||!premium||l.premiumClaimed||busy} onClick={()=>void action('/api/seasons/rewards/claim',{level:l.level,track:'premium'})} className="mt-2 min-h-10 w-full rounded-xl bg-secondary px-3 text-xs font-bold disabled:opacity-40">{l.premiumClaimed?'Odebrano':!premium?'Wymaga Premium':unlocked?'Odbierz':'Zablokowana'}</button>
      </div>
     </div>
    </article>
   })}
  </div>
  <div className="flex justify-end"><Link href="/seasons/collection" className="min-h-11 rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 py-3 text-sm font-bold text-violet-200">Otwórz kolekcję kosmetyków →</Link></div>
  <SeasonsTasks/>
 </div>
}
