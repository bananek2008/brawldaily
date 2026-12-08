'use client'
import useSWR from 'swr'
import { useState } from 'react'
import { fetcher } from './use-api'
type R={type:string;amount:number;label:string;emoji:string}
type S={balance:number;wallet:{brawl_keys:number;box_fragments:number};canDailyDrop:boolean;canDailyBox:boolean;claims:Array<{source:string;rewards:R[];created_at:string}>;fragmentGoal:number}
export function RewardsView(){
 const {data,mutate,isLoading}=useSWR<S>('/api/rewards',fetcher)
 const [busy,setBusy]=useState(false),[result,setResult]=useState<R[]|null>(null),[error,setError]=useState('')
 async function act(action:string,kind?:string){
  setBusy(true);setError('');setResult(null)
  try{const r=await fetch('/api/rewards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,kind})});const d=await r.json();if(!r.ok)throw new Error(d.error==='already_claimed'?'Nagroda za dzisiaj została już odebrana.':d.error==='not_enough_fragments'?'Masz za mało fragmentów.':'Operacja nie powiodła się.');if(d.rewards)setResult(d.rewards);await mutate()}catch(e){setError(e instanceof Error?e.message:'Błąd')}finally{setBusy(false)}
 }
 if(isLoading||!data)return <div className="bd-card rounded-3xl border p-5 text-sm text-muted-foreground">Ładowanie nagród…</div>
 return <div className="space-y-5">
  <div className="grid grid-cols-2 gap-3"><div className="bd-card rounded-2xl border p-4"><p className="text-xs text-muted-foreground">BrawlCoins</p><p className="mt-1 text-2xl font-black">🪙 {data.balance}</p></div><div className="bd-card rounded-2xl border p-4"><p className="text-xs text-muted-foreground">BrawlKeys</p><p className="mt-1 text-2xl font-black">🔑 {data.wallet.brawl_keys}</p></div></div>
  <section className="bd-card rounded-2xl border p-4"><div className="flex justify-between text-sm"><b>Fragmenty BrawlDaily Box</b><b>{data.wallet.box_fragments}/{data.fragmentGoal} 🧩</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary" style={{width:Math.min(100,data.wallet.box_fragments/data.fragmentGoal*100)+'%'}}/></div><button disabled={busy||data.wallet.box_fragments<data.fragmentGoal} onClick={()=>act('exchange_fragments')} className="mt-3 min-h-10 rounded-xl bg-secondary px-4 text-sm font-bold disabled:opacity-40">Wymień 10 fragmentów na Box</button></section>
  <div className="grid gap-3 sm:grid-cols-2"><article className="bd-card rounded-3xl border p-5"><div className="text-4xl">⭐</div><h2 className="mt-2 text-xl font-black">BrawlDaily Drop</h2><p className="mt-1 text-sm text-muted-foreground">Jedna losowa nagroda z dziennej puli.</p><button disabled={busy||!data.canDailyDrop} onClick={()=>act('open','drop')} className="mt-4 min-h-11 w-full rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-40">{data.canDailyDrop?'Otwórz Drop':'Odebrano dzisiaj'}</button></article><article className="bd-card rounded-3xl border p-5"><div className="text-4xl">📦</div><h2 className="mt-2 text-xl font-black">BrawlDaily Box</h2><p className="mt-1 text-sm text-muted-foreground">Większa nagroda — kilka zasobów naraz.</p><button disabled={busy||!data.canDailyBox} onClick={()=>act('open','box')} className="mt-4 min-h-11 w-full rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-40">{data.canDailyBox?'Otwórz Box':'Odebrano dzisiaj'}</button></article></div>
  {error&&<p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">{error}</p>}
  {result&&<section aria-live="polite" className="bd-card rounded-2xl border p-4"><b>Zdobywasz!</b><div className="mt-3 flex flex-wrap gap-2">{result.map((r,i)=><span key={i} className="rounded-xl bg-secondary px-3 py-2 text-sm font-bold">{r.emoji} {r.label} ×{r.amount}</span>)}</div></section>}
  <section className="bd-card rounded-3xl border p-5"><h2 className="text-lg font-black">Historia nagród</h2>{!data.claims.length?<p className="mt-3 text-sm text-muted-foreground">Nie masz jeszcze odebranych nagród.</p>:<ul className="mt-3 space-y-3">{data.claims.map((c,i)=><li key={i} className="flex justify-between gap-3 border-b border-border pb-3 last:border-0"><div><b>{c.source==='drop'?'BrawlDaily Drop':c.source==='box'?'BrawlDaily Box':'Wymiana fragmentów'}</b><p className="text-sm text-muted-foreground">{(c.rewards||[]).map(r=>r.emoji+' '+r.label+' ×'+r.amount).join(' · ')}</p></div><time className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString('pl-PL')}</time></li>)}</ul>}</section>
 </div>
}
