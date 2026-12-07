'use client'
import useSWR from 'swr'
import {useState} from 'react'
import {fetcher,send} from '@/components/use-api'
export function SeasonsAdmin(){
 const {data,mutate}=useSWR('/api/admin/seasons',fetcher)
 const [month,setMonth]=useState('2027-01'),[name,setName]=useState('Nowa era'),[subtitle,setSubtitle]=useState('Nowy rozdział na arenie'),[theme,setTheme]=useState('neon-frontier'),[accent,setAccent]=useState('#8b5cf6'),[note,setNote]=useState('')
 async function post(body:unknown){const r=await send<any>('/api/admin/seasons','POST',body);setNote(r.ok?'Zapisano sezon.':`Błąd: ${r.data.error??r.status}`);if(r.ok)void mutate()}
 return <div className="flex flex-col gap-4">
  <section className="rounded-3xl border border-border bg-card p-5"><h1 className="font-heading text-2xl font-bold">Sezony · panel administratora</h1><p className="mt-1 text-sm text-muted-foreground">Przygotuj sezon z wyprzedzeniem. Nowy sezon domyślnie pozostaje nieopublikowany.</p>
   <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Miesiąc<input type="month" value={month} onChange={e=>setMonth(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3"/></label><label className="text-sm">Nazwa<input value={name} onChange={e=>setName(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3"/></label><label className="text-sm">Opis<input value={subtitle} onChange={e=>setSubtitle(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3"/></label><label className="text-sm">Motyw / slug<input value={theme} onChange={e=>setTheme(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3"/></label><label className="text-sm">Kolor akcentu<input type="color" value={accent} onChange={e=>setAccent(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-2"/></label></div>
   <button onClick={()=>void post({action:'create',month,name,subtitle,theme,accent})} className="mt-4 min-h-11 rounded-xl bg-primary px-4 font-bold text-primary-foreground">Utwórz 35 poziomów</button><p role="status" className="mt-2 text-sm text-muted-foreground">{note}</p>
  </section>
  <section className="rounded-3xl border border-border bg-card p-5"><h2 className="font-heading text-xl font-bold">Zapisane sezony</h2><div className="mt-3 flex flex-col gap-2">{(data?.seasons??[]).map((s:any)=><div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary p-3"><div><p className="font-bold">#{s.season_number} · {s.name}</p><p className="text-xs text-muted-foreground">{s.id} · {s.published?'Opublikowany':'Szkic'}</p></div><button onClick={()=>void post({action:'publish',id:s.id,published:!s.published})} className="min-h-10 rounded-xl bg-card px-3 text-sm font-bold">{s.published?'Wycofaj publikację':'Opublikuj'}</button></div>)}</div></section>
 </div>
}
