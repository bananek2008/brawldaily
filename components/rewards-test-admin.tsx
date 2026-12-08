'use client'
import {useEffect,useState} from 'react'
import useSWR from 'swr'
import {Card} from './ui-bits'
import {fetcher} from './use-api'
import {CurrencyMark} from './currency-mark'

type Reward={type:string;amount:number;label:string;emoji:string;itemId?:string;rarity?:string}
export function RewardsTestAdmin(){
 const {data:art}=useSWR<any>('/api/admin/reward-assets',fetcher)
 const [kind,setKind]=useState<'drop'|'box'|null>(null)
 const [result,setResult]=useState<Reward[]|null>(null)
 const [revealed,setRevealed]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 useEffect(()=>{if(result){const timer=window.setTimeout(()=>setRevealed(true),1000);return()=>window.clearTimeout(timer)}},[result])
 async function test(next:'drop'|'box'){
  setBusy(true);setError('');setKind(next);setResult(null);setRevealed(false)
  try{
   const response=await fetch('/api/admin/rewards/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:next})})
   const data=await response.json()
   if(!response.ok)throw new Error(data.error==='empty_pool'?'Pula nagród jest pusta.':'Nie udało się uruchomić testu.')
   setResult(data.rewards)
  }catch(e){setKind(null);setError(e instanceof Error?e.message:'Błąd połączenia.')}
  finally{setBusy(false)}
 }
 const assets=new Map((art?.items??[]).map((x:any)=>[x.item_id,x]))
 return <div className="space-y-4">
  <Card><h2 className="font-heading text-lg font-bold">Testowanie Dropów i Boxów</h2><p className="mt-1 text-sm text-muted-foreground">Uruchom podgląd losowania na aktualnej konfiguracji. Animacja i wynik są takie jak przy normalnym otwieraniu, ale to wyłącznie symulacja: nic nie trafia do ekwipunku, salda, historii nagród ani liczników gracza. Test zapisuje wyłącznie wpis audytowy administratora.</p>
   <div className="mt-4 grid gap-3 sm:grid-cols-2"><button disabled={busy} onClick={()=>void test('drop')} className="min-h-14 rounded-2xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50">{busy&&kind==='drop'?'Losowanie…':'⭐ Testuj BrawlDaily Drop'}</button><button disabled={busy} onClick={()=>void test('box')} className="min-h-14 rounded-2xl bg-secondary px-4 font-bold disabled:opacity-50">{busy&&kind==='box'?'Losowanie…':'📦 Testuj BrawlDaily Box'}</button></div>
   {error&&<p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
  </Card>
  {kind&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"><section role="dialog" aria-modal="true" aria-labelledby="reward-test-title" className="bd-card w-full max-w-md rounded-3xl border p-6 text-center shadow-2xl">
   {!result?<><div className="mx-auto flex size-24 items-center justify-center rounded-3xl bg-secondary text-5xl animate-bounce">{kind==='drop'?'⭐':'📦'}</div><h2 id="reward-test-title" className="mt-4 text-2xl font-black">Testowe otwieranie {kind==='drop'?'Dropa':'Boxa'}</h2><p className="mt-2 text-sm text-muted-foreground">Symulacja losowania nagrody…</p><div className="mx-auto mt-4 size-8 animate-spin rounded-full border-4 border-primary border-t-transparent"/></>:!revealed?<><div className="mx-auto flex size-24 items-center justify-center rounded-3xl bg-secondary text-5xl animate-spin">{kind==='drop'?'⭐':'📦'}</div><h2 id="reward-test-title" className="mt-4 text-2xl font-black">Nagroda jest gotowa!</h2><p className="mt-2 text-sm text-muted-foreground">To tylko test — nagrody nie zostaną przyznane.</p><button onClick={()=>setRevealed(true)} className="mt-5 min-h-11 rounded-xl bg-primary px-5 font-bold text-primary-foreground">Pomiń animację</button></>:<><h2 id="reward-test-title" className="text-2xl font-black">{kind==='drop'?'BrawlDaily Drop — test':'BrawlDaily Box — test'}</h2><p className="mt-1 text-sm text-muted-foreground">Wylosowana zawartość · bez przyznawania nagród</p><div className="mt-4 flex flex-wrap justify-center gap-2">{result.map((r,i)=>{const a:any=assets.get(r.itemId??'');return <div key={i} className="flex min-w-32 flex-col items-center gap-1 rounded-2xl border border-border bg-secondary/60 p-3"><div className="relative flex size-12 items-center justify-center text-3xl">{r.type==='bc'?<CurrencyMark type="brawlcoins" className="size-9"/>:a?.emoji??r.emoji}{a?.image_data_url&&<img src={a.image_data_url} alt="" className="absolute inset-0 size-full object-contain"/>}</div><b className="text-sm">{a?.display_name||r.label}</b><span className="text-xs text-muted-foreground">×{r.amount}</span>{r.rarity&&<span className="text-[10px] uppercase text-muted-foreground">{r.rarity}</span>}</div>})}</div><p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs font-semibold">Tryb testowy — konto i nagrody graczy nie zostały zmienione.</p><button onClick={()=>{setKind(null);setResult(null);setRevealed(false)}} className="mt-5 min-h-11 w-full rounded-xl bg-primary px-5 font-bold text-primary-foreground">Zamknij test</button></>}
  </section></div>}
 </div>
}
