'use client'
import useSWR from 'swr'
import {useEffect,useState} from 'react'
import {fetcher,send} from '@/components/use-api'
import {CurrencyMark} from '@/components/currency-mark'

const groups=[['daily','Dzienne'],['weekly','Tygodniowe'],['seasonal','Sezonowe'],['special','Specjalne']] as const
function left(value:string,now:number){
 const ms=Math.max(0,new Date(value).getTime()-now)
 const d=Math.floor(ms/86400000),h=String(Math.floor(ms/3600000)%24).padStart(2,'0'),m=String(Math.floor(ms/60000)%60).padStart(2,'0'),s=String(Math.floor(ms/1000)%60).padStart(2,'0')
 return d?`${d} d ${h} godz. ${m} min`:`${h}:${m}:${s}`
}
export function SeasonsTasks(){
 const {data,mutate,isLoading}=useSWR('/api/seasons/tasks',fetcher,{refreshInterval:15000,revalidateOnFocus:true,revalidateOnReconnect:true})
 const [tab,setTab]=useState('daily'),[busy,setBusy]=useState(''),[note,setNote]=useState(''),[now,setNow]=useState(Date.now())
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer)},[])
 async function claim(id:string){
  setBusy(id)
  const r=await send<any>('/api/seasons/tasks','POST',{taskId:id})
  setBusy('')
  if(r.ok)setNote(r.data.xp>0?'Przyznano '+r.data.xp+' Season XP'+(r.data.bonus?' + '+r.data.bonus+' XP bonusu za komplet!':'')+'.':'Zadanie zaliczone. Limit Season XP dla tego okresu został już wykorzystany.')
  else if(r.data.error==='not_complete')setNote('To zadanie nie jest jeszcze ukończone.')
  else if(r.data.error==='already_claimed')setNote('Nagroda została już odebrana.')
  else if(r.data.error==='cooldown')setNote('Następny etap odblokuje się za '+left(r.data.unlockAt,now)+'.')
  else if(r.data.error==='mission_locked')setNote('Najpierw ukończ i odbierz poprzedni etap sezonowy.')
  else setNote('Nie udało się odebrać XP.')
  await mutate()
 }
 if(isLoading)return <p className="text-sm text-muted-foreground">Ładowanie zadań sezonowych…</p>
 const items=(data?.tasks??[]).filter((x:any)=>x.category===tab).sort((a:any,b:any)=>tab==='seasonal'?a.id.localeCompare(b.id):0)
 const nextSeasonal=tab==='seasonal'?items.find((x:any)=>!x.claimed&&x.locked&&x.unlockAt):null
 return <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
  <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.2em] text-violet-400">BrawlDaily Seasons</p><h2 className="font-heading text-2xl font-bold">Wyzwania sezonowe</h2><p className="text-sm text-muted-foreground">Postęp jest liczony z aktywności zapisanej na serwerze.</p></div><span className="rounded-xl bg-secondary px-3 py-2 text-xs font-bold">{items.length} zadań · {tab==='daily'?'cel: 7':tab==='weekly'?'cel: 15':tab==='seasonal'?'cel: 10':'wydarzenia'}</span></div>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{groups.map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={`min-h-11 rounded-xl border px-3 text-sm font-bold ${tab===id?'border-violet-400 bg-violet-500/15 text-violet-300':'border-border bg-background'}`}>{label}</button>)}</div>
  {tab==='seasonal'&&<div className="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3 text-sm">
   <p className="font-bold text-violet-100">10 etapów na cały sezon</p>
   <p className="mt-1 text-violet-100/75">Po odebraniu etapu następny odblokuje się po 6 godzinach. Wymagania rosną stopniowo, a cały łańcuch ma duży zapas czasu do końca sezonu.</p>
   {nextSeasonal&&<p className="mt-2 font-black tabular-nums text-amber-200">Odblokowanie następnego etapu za: {left(nextSeasonal.unlockAt,now)}</p>}
  </div>}
  <p role="status" className="text-sm text-muted-foreground">{note}</p>
  {!items.length?<p className="rounded-2xl bg-secondary p-5 text-sm text-muted-foreground">Brak aktywnych zadań w tej kategorii.</p>:<div className="grid gap-3 md:grid-cols-2">{items.map((t:any)=><article key={t.id} className={`rounded-2xl border bg-background p-4 ${t.locked?'border-dashed border-violet-400/40':'border-border'} ${t.claimed?'opacity-70':''}`}>
   <div className="flex items-start gap-3"><div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20">{t.image_url?<img src={t.image_url} alt="" className="size-full object-cover"/>:<span className="text-[10px] font-black uppercase tracking-widest text-violet-300">{t.difficulty}</span>}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{t.title}</h3><span className="rounded-full bg-secondary px-2 py-1 text-[10px] font-bold uppercase">{t.claimed?'ODEBRANO':t.locked?'ZABLOKOWANA':t.difficulty}</span></div><p className="mt-1 text-sm text-muted-foreground">{t.description}</p></div></div>
   <div className="mt-4 flex items-center justify-between text-xs"><span>{t.locked?'Postęp wstrzymany':`Postęp: ${t.progress}/${t.target_count}`}</span><strong className="inline-flex items-center gap-1 text-violet-300">+<CurrencyMark type="xp" className="size-4"/>{t.xp_reward} Season XP</strong></div>
   {!t.locked&&<div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500" style={{width:(100*t.progress/Math.max(1,t.target_count))+'%'}}/></div>}
   {t.locked&&<div className="mt-2 rounded-xl border border-dashed border-violet-400/25 bg-violet-500/5 p-3 text-xs">{t.unlockAt&&t.lockReason==='cooldown'?<><p className="font-bold text-amber-200">Kolejny etap będzie dostępny za</p><p className="mt-1 font-black tabular-nums text-amber-100">{left(t.unlockAt,now)}</p></>:<p className="text-muted-foreground">Ukończ i odbierz poprzedni etap, aby odblokować to zadanie.</p>}</div>}
   <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{tab==='seasonal'?'Koniec sezonu za: ':t.category==='daily'?'Reset dzienny za: ':t.category==='weekly'?'Reset tygodniowy za: ':'Koniec wydarzenia za: '}{left(t.period_ends_at,now)}</span><button disabled={!!t.locked||!t.complete||t.claimed||busy!==''} onClick={()=>void claim(t.id)} className="min-h-10 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-40">{t.locked?'Zablokowana':busy===t.id?'Odbieranie…':t.claimed?'Odebrano':t.complete?'Odbierz XP':'W trakcie'}</button></div>
  </article>)}</div>}
  <p className="text-xs text-muted-foreground">Bonus za komplet: +10 XP za wszystkie dzienne lub +30 XP za wszystkie tygodniowe zadania. Każde zadanie można odebrać tylko raz w swoim okresie.</p>
 </section>
}
