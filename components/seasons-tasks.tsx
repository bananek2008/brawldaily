'use client'
import useSWR from 'swr'
import {useState} from 'react'
import {fetcher,send} from '@/components/use-api'
import { CurrencyMark } from '@/components/currency-mark'
const groups=[['daily','Dzienne'],['weekly','Tygodniowe'],['seasonal','Sezonowe'],['special','Specjalne']] as const
function left(v:string){const ms=new Date(v).getTime()-Date.now();if(ms<=0)return 'Koniec';const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000);return d?d+' d '+h+' godz.':h+' godz. '+m+' min'}
export function SeasonsTasks(){
 const {data,mutate,isLoading}=useSWR('/api/seasons/tasks',fetcher,{refreshInterval:60000})
 const [tab,setTab]=useState('daily'),[busy,setBusy]=useState(''),[note,setNote]=useState('')
 async function claim(id:string){
  setBusy(id)
  const r=await send<any>('/api/seasons/tasks','POST',{taskId:id})
  setBusy('')
  if(r.ok)setNote(r.data.xp>0?'Przyznano '+r.data.xp+' Season XP'+(r.data.bonus?' + '+r.data.bonus+' XP bonusu za komplet!':'')+'.': 'Zadanie zaliczone. Limit Season XP dla tego okresu został już wykorzystany.')
  else if(r.data.error==='not_complete')setNote('To zadanie nie jest jeszcze ukończone.')
  else if(r.data.error==='already_claimed')setNote('Nagroda została już odebrana.')
  else if(r.data.error==='cooldown')setNote('Następne zadanie odblokuje się za '+left(r.data.unlockAt)+'.')
  else setNote('Nie udało się odebrać XP.')
  if(r.ok)await mutate()
 }
 if(isLoading)return <p className="text-sm text-muted-foreground">Ładowanie zadań sezonowych…</p>
 const items=(data?.tasks??[]).filter((x:any)=>x.category===tab).sort((a:any,b:any)=>tab==='seasonal'?a.id.localeCompare(b.id):0)
 return <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
  <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.2em] text-violet-400">BrawlDaily Seasons</p><h2 className="font-heading text-2xl font-bold">Wyzwania sezonowe</h2><p className="text-sm text-muted-foreground">Postęp jest liczony z aktywności zapisanej na serwerze.</p></div><span className="rounded-xl bg-secondary px-3 py-2 text-xs font-bold">{items.length} zadań · {tab==='daily'?'cel: 7':tab==='weekly'?'cel: 15':tab==='seasonal'?'cel: 10':'wydarzenia'}</span></div>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{groups.map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={`min-h-11 rounded-xl border px-3 text-sm font-bold ${tab===id?'border-violet-400 bg-violet-500/15 text-violet-300':'border-border bg-background'}`}>{label}</button>)}</div>
  <p role="status" className="text-sm text-muted-foreground">{note}</p>
  {!items.length?<p className="rounded-2xl bg-secondary p-5 text-sm text-muted-foreground">Brak aktywnych zadań w tej kategorii.</p>:<div className="grid gap-3 md:grid-cols-2">{items.map((t:any)=><article key={t.id} className={`rounded-2xl border bg-background p-4 ${t.locked?'border-dashed border-violet-400/40 opacity-75':'border-border'}`}>
   <div className="flex items-start gap-3"><div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20">{t.image_url?<img src={t.image_url} alt="" className="size-full object-cover"/>:<span className="text-[10px] font-black uppercase tracking-widest text-violet-300">{t.difficulty}</span>}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{t.title}</h3><span className="rounded-full bg-secondary px-2 py-1 text-[10px] font-bold uppercase">{t.locked?'ZABLOKOWANA':t.difficulty}</span></div><p className="mt-1 text-sm text-muted-foreground">{t.description}</p></div></div>
   <div className="mt-4 flex items-center justify-between text-xs"><span>{t.locked?(t.lockReason==='cooldown'&&t.unlockAt?'Odblokuje się za '+left(t.unlockAt):'Odblokuj poprzednią misję'):`Postęp: ${t.progress}/${t.target_count}`}</span><strong className="inline-flex items-center gap-1 text-violet-300">+<CurrencyMark type="xp" className="size-4"/>{t.xp_reward} Season XP</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500" style={{width:(100*t.progress/Math.max(1,t.target_count))+'%'}}/></div>
   <div className="mt-3 flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">Reset / koniec: {left(t.period_ends_at)}</span><button disabled={!!t.locked||!t.complete||t.claimed||busy!==''} onClick={()=>void claim(t.id)} className="min-h-10 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-40">{t.locked?'Zablokowana':busy===t.id?'Odbieranie…':t.claimed?'Odebrano':t.complete?'Odbierz XP':'W trakcie'}</button></div>
  </article>)}</div>}
  <p className="text-xs text-muted-foreground">Bonus za komplet: +10 XP za wszystkie dzienne lub +30 XP za wszystkie tygodniowe zadania. Każde zadanie można odebrać tylko raz w swoim okresie.</p>
 </section>
}
