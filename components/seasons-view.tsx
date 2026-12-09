'use client'
import useSWR from 'swr'
import { useEffect, useMemo, useState } from 'react'
import { fetcher, send } from '@/components/use-api'
import { SeasonsTasks } from '@/components/seasons-tasks'
import { CurrencyMark } from '@/components/currency-mark'

type Reward={type:string;name:string;amount?:number;rarity?:string;image_url?:string|null;description?:string}
type Level={level:number;xp_required:number;free_reward:Reward;premium_reward:Reward;freeClaimed:boolean;premiumClaimed:boolean}
function dateLabel(value:string){return new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Warsaw'}).format(new Date(value))}
function clock(ms:number){if(ms<=0)return '00:00:00:00';const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000);return [d,h,m,s].map(x=>String(x).padStart(2,'0')).join(':')}
export function SeasonsView(){
 const {data,mutate,isLoading}=useSWR('/api/seasons',fetcher,{refreshInterval:30000})
 const [note,setNote]=useState('')
 const [busy,setBusy]=useState(false)
 const [tab,setTab]=useState<'pass'|'missions'>('pass')
 const [now,setNow]=useState(()=>Date.now())
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer)},[])
 const s=data?.season
 async function action(url:string,body?:unknown){
  setBusy(true);const r=await send<any>(url,'POST',body);setBusy(false)
  setNote(r.ok?'Operacja zakończona.':({insufficient_bc:'Za mało BrawlCoins.',already_premium:'Premium jest już aktywne.',level_locked:'Ten poziom jest jeszcze zablokowany.',premium_required:'Wymagane Premium.',already_claimed:'Ta nagroda została już odebrana.'} as Record<string,string>)[r.data.error]??'Nie udało się wykonać operacji.')
  if(r.ok)await mutate()
 }
 if(isLoading)return <p className="text-sm text-muted-foreground">Ładowanie sezonu…</p>
 if(!s)return <><section className="rounded-3xl border border-border bg-card p-8"><h1 className="font-heading text-3xl font-bold">BrawlDaily Seasons</h1><p className="mt-2 text-muted-foreground">Obecnie nie ma opublikowanego sezonu.</p></section></>
 const claimedXp=Number(s.xp),level=Number(s.level),premium=!!s.premium,levels=s.levels as Level[],maxLevel=levels.length||1
 const currentXp=Number(s.currentXp??0),nextXp=s.nextXp===null?null:Number(s.nextXp),remaining=nextXp===null?0:Math.max(0,nextXp-claimedXp)
 const progress=nextXp===null?100:Math.min(100,Math.max(0,(claimedXp-currentXp)/Math.max(1,nextXp-currentXp)*100))
 const endMs=new Date(s.season.ends_at).getTime()-now
 const tracks=[{key:'free' as const,label:'BEZPŁATNA',tone:'emerald',rewardKey:'free_reward' as const,claimedKey:'freeClaimed' as const},{key:'premium' as const,label:'PREMIUM',tone:'amber',rewardKey:'premium_reward' as const,claimedKey:'premiumClaimed' as const}]
 return <div className="flex flex-col gap-5">
  <section className="relative overflow-hidden rounded-[2rem] border border-violet-400/30 bg-gradient-to-br from-[#101b36] via-[#30205b] to-[#071b35] p-5 sm:p-8" style={s.season.banner_url?{backgroundImage:'linear-gradient(120deg,rgba(8,13,31,.94),rgba(22,16,55,.72)),url('+JSON.stringify(s.season.banner_url)+')',backgroundSize:'cover',backgroundPosition:'center'}:undefined}>
   <div className="absolute -right-12 -top-20 size-64 rounded-full bg-fuchsia-500/20 blur-3xl"/>
   <div className="relative">
    <p className="text-xs font-black uppercase tracking-[.25em] text-violet-200">BRAWLDAILY SEASONS · SEZON {s.season.season_number}</p>
    <h1 className="mt-2 font-heading text-4xl font-bold sm:text-5xl">{s.season.name}</h1>
    <p className="mt-2 max-w-xl text-sm text-violet-100/80">{s.season.subtitle}</p>
    <p className="mt-2 text-xs text-violet-100/65">{dateLabel(s.season.starts_at)} – {dateLabel(new Date(new Date(s.season.ends_at).getTime()-60000).toISOString())} · czas polski</p>
    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
     <div className="rounded-2xl bg-black/25 p-3"><p className="text-xs text-violet-100/70">Twój poziom</p><p className="text-2xl font-bold">{level}/{maxLevel}</p></div>
     <div className="rounded-2xl bg-black/25 p-3"><p className="text-xs text-violet-100/70">Zdobyte Season XP</p><p className="flex items-center gap-2 text-2xl font-bold"><CurrencyMark type="xp" className="size-7"/>{claimedXp.toLocaleString('pl-PL')}</p></div>
     <div className="col-span-2 rounded-2xl bg-black/25 p-3 sm:col-span-1"><p className="text-xs text-violet-100/70">Do końca sezonu</p><p className="font-mono text-xl font-black tracking-wider tabular-nums">{clock(endMs)}</p></div>
    </div>
    <div className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-4">
     <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wider text-violet-100/70">Postęp do kolejnego poziomu</p><p className="mt-1 text-lg font-black">{nextXp===null?'Maksymalny poziom osiągnięty':`Poziom ${level+1} · brakuje ${remaining.toLocaleString('pl-PL')} XP`}</p></div><p className="text-sm font-bold tabular-nums text-cyan-200">{nextXp===null?'100%':`${Math.floor(progress)}%`}</p></div>
     <div className="mt-3 h-4 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 shadow-[0_0_18px_rgba(103,232,249,.4)] transition-[width] duration-700" style={{width:progress+'%'}}/></div>
     <div className="mt-2 flex justify-between gap-2 text-xs text-violet-100/65"><span className="inline-flex items-center gap-1"><CurrencyMark type="xp" className="size-4"/>{claimedXp.toLocaleString('pl-PL')} XP</span><span className="inline-flex items-center gap-1">{nextXp===null?'Ukończono karnet':<><CurrencyMark type="xp" className="size-4"/>{nextXp.toLocaleString('pl-PL')} XP do poziomu {level+1}</>}</span></div>
    </div>
    {!premium&&<button disabled={busy} onClick={()=>void action('/api/seasons/premium')} className="bd-pass-purchase mt-5 min-h-12 rounded-2xl bg-amber-300 px-5 font-extrabold disabled:opacity-50">Kup Premium · {Number(s.season.premium_price).toLocaleString('pl-PL')} <CurrencyMark type="brawlcoins" className="inline-block size-4 align-text-bottom"/> BC</button>}
    {premium&&<p className="mt-4 inline-flex rounded-xl bg-emerald-400/15 px-3 py-2 text-sm font-bold text-emerald-200">✓ Premium odblokowane na ten sezon</p>}
    <p role="status" className="mt-2 text-sm text-violet-100">{note}</p>
   </div>
  </section>
  <nav aria-label="Sekcje karnetu" className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-2">
   <button type="button" onClick={()=>setTab('pass')} aria-pressed={tab==='pass'} className={`min-h-12 rounded-xl px-3 text-sm font-extrabold transition ${tab==='pass'?'bg-primary text-primary-foreground shadow':'text-muted-foreground hover:bg-secondary'}`}>Karnet · {level}/{maxLevel}</button>
   <button type="button" onClick={()=>setTab('missions')} aria-pressed={tab==='missions'} className={`min-h-12 rounded-xl px-3 text-sm font-extrabold transition ${tab==='missions'?'bg-primary text-primary-foreground shadow':'text-muted-foreground hover:bg-secondary'}`}>Misje i Season XP</button>
  </nav>
  {tab==='missions'?<SeasonsTasks/>:<section className="flex flex-col gap-4">
   <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-heading text-2xl font-bold">Ścieżki nagród</h2><p className="text-sm text-muted-foreground">Dwie niezależne kolumny. Odbieraj nagrody w miarę zdobywania Season XP.</p></div><span className="rounded-xl bg-secondary px-3 py-2 text-sm font-bold">{levels.length} poziomów</span></div>
   <div className="grid grid-cols-2 gap-2 sm:gap-4">
    {tracks.map(track=><div key={track.key} className="min-w-0">
     <div className={`sticky top-0 z-10 mb-2 rounded-xl border p-2 text-center text-xs font-black tracking-wider backdrop-blur sm:p-3 sm:text-sm ${track.key==='free'?'border-emerald-400/30 bg-emerald-950/90 text-emerald-200':'border-amber-400/30 bg-amber-950/90 text-amber-200'}`}>{track.label}{track.key==='premium'&&!premium?' · ZABLOKOWANA':''}</div>
     <div className="flex flex-col gap-2 sm:gap-3">
      {levels.map(l=>{const reward=l[track.rewardKey],unlocked=claimedXp>=Number(l.xp_required),claimed=l[track.claimedKey],canClaim=unlocked&&!claimed&&!busy&&(track.key==='free'||premium);return <article key={l.level} className={`min-w-0 rounded-xl border p-2 transition sm:rounded-2xl sm:p-3 ${unlocked?(track.key==='free'?'border-emerald-400/40 bg-emerald-500/5':'border-amber-400/40 bg-amber-500/5'):'border-border bg-card'} ${level===l.level?'ring-2 ring-primary/60':''}`}>
       <div className="flex items-center justify-between gap-1"><span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">POZIOM</span><span className={`rounded-lg px-2 py-1 text-xs font-black ${unlocked?'bg-emerald-500/15 text-emerald-300':'bg-secondary text-muted-foreground'}`}>{l.level}</span></div>
       <div className="mt-2 flex flex-col items-center gap-2 text-center sm:flex-row sm:items-center sm:text-left">
        <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary sm:size-14">{reward.image_url?<img src={reward.image_url} alt="" className="size-full object-contain"/>:<span className="px-1 text-[8px] font-bold uppercase leading-tight text-muted-foreground">{reward.type==='brawlcoins'?'BC':reward.type}</span>}</div>
        <div className="min-w-0"><p className="line-clamp-2 text-[11px] font-bold leading-tight sm:text-sm">{reward.name}</p><p className="mt-1 text-[10px] text-muted-foreground sm:text-xs">{reward.type==='brawlcoins'?'+ '+reward.amount+' BC':reward.rarity??reward.type}</p></div>
       </div>
       <p className="mt-2 flex items-center justify-center gap-1 text-[9px] text-muted-foreground sm:justify-start sm:text-[10px]"><CurrencyMark type="xp" className="size-3.5"/>{Number(l.xp_required).toLocaleString('pl-PL')} XP</p>
       <button disabled={!canClaim} onClick={()=>void action('/api/seasons/rewards/claim',{level:l.level,track:track.key})} className={`mt-2 min-h-9 w-full rounded-lg px-1 text-[10px] font-extrabold sm:min-h-10 sm:rounded-xl sm:text-xs ${claimed?'bg-emerald-500/15 text-emerald-300':'bg-secondary hover:bg-primary/15'} disabled:cursor-not-allowed disabled:opacity-45`}>{claimed?'✓ Odebrano':!unlocked?'Zablokowana':track.key==='premium'&&!premium?'Premium':busy?'Chwila…':'Odbierz'}</button>
      </article>})}
     </div>
    </div>)}
   </div>
  </section>}
 </div>
}
