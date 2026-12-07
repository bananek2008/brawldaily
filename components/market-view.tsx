'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import { PackageCheck, ShoppingBag, Sparkles } from 'lucide-react'
import { AuthGate } from './auth-gate'
import { Card } from './ui-bits'
import { CurrencyMark } from './currency-mark'
import { fetcher } from './use-api'

type Category = 'all' | 'pin' | 'spray' | 'profile_icon' | 'title' | 'profile_theme'
type Rarity = 'common' | 'rare' | 'epic' | 'mythic' | 'legendary' | 'limited'
type Item = {
  id: string
  name: string
  description: string
  category: Exclude<Category, 'all'>
  rarity: Rarity
  price: number
  image_url: string | null
  emoji: string
  owned: boolean
  bonus_config: Record<string,number>
  offer_type: string
  ends_at: string | null
  featured: boolean
}
type MarketData = { balance:number; items:Item[]; ownedCount:number; bonuses:{daily:number;weekly:number;monthly:number;event:number;cap:Record<string,number>}; activeEvents:{id:string;name:string;ends_at:string;bonus_config:Record<string,number>}[]; collections:{id:string;name:string;description:string;emoji:string;reward_bc:number;rewardItemName:string|null;ownedCount:number;totalCount:number;completion:number;claimed:boolean}[]; bundles:{id:string;name:string;description:string;emoji:string;price:number;ends_at:string|null;ownedCount:number;totalCount:number;available:boolean}[] }

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'pin', label: 'Piny' },
  { id: 'spray', label: 'Spraye' },
  { id: 'profile_icon', label: 'Ikony profilu' },
  { id: 'title', label: 'Tytuły' },
  { id: 'profile_theme', label: 'Motywy / tła' },
]
const RARITY: Record<Rarity, { label: string; color: string }> = {
  common: { label: 'Pospolity', color: '#a1a1aa' },
  rare: { label: 'Rzadki', color: '#38bdf8' },
  epic: { label: 'Epicki', color: '#a78bfa' },
  mythic: { label: 'Mityczny', color: '#f472b6' },
  legendary: { label: 'Legendarny', color: '#fbbf24' },
  limited: { label: 'Specjalny / Limitowany', color: '#fb7185' },
}
const CATEGORY_LABEL: Record<Exclude<Category, 'all'>, string> = {
  pin: 'Pin',
  spray: 'Spray',
  profile_icon: 'Ikona profilu',
  title: 'Tytuł', profile_theme:'Tło profilu',
}
const ERROR_LABEL: Record<string, string> = {
  insufficient_funds: 'Masz za mało BrawlCoins na ten zakup.',
  already_owned: 'Ten przedmiot jest już w Twojej kolekcji.',
  not_found: 'Ten przedmiot nie jest już dostępny.',
  server: 'Nie udało się zrealizować zakupu. Spróbuj ponownie.',
  bundle_contains_owned: 'Masz już co najmniej jeden przedmiot z tego zestawu.',
  not_available: 'Ten zestaw zawiera ofertę, która nie jest już dostępna.',
}


function OfferCountdown({endsAt,weekly=false}:{endsAt:string|null;weekly?:boolean}){
  const [now,setNow]=useState(0)
  useEffect(()=>{const tick=()=>setNow(Date.now());tick();const timer=setInterval(tick,60_000);return()=>clearInterval(timer)},[])
  let end=endsAt?new Date(endsAt).getTime():0
  if(weekly&&now){const next=new Date(now);const days=(8-next.getDay())%7||7;next.setDate(next.getDate()+days);next.setHours(0,0,0,0);end=next.getTime()}
  if(!now||!end)return <span>—</span>
  const left=Math.max(0,end-now),days=Math.floor(left/86_400_000),hours=Math.floor((left%86_400_000)/3_600_000),minutes=Math.floor((left%3_600_000)/60_000)
  return <span>{days>0?days+'d ':''}{hours}h {minutes}m</span>
}

function MarketInner() {
  const { data, error, mutate } = useSWR<MarketData>('/api/market', fetcher)
  const [category, setCategory] = useState<Category>('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Item | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null)

  const buy = async () => {
    if (!selected || busy) return
    setBusy(true)
    setMessage(null)
    try {
      const response = await fetch('/api/market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: selected.id }),
      })
      const result = await response.json()
      if (!response.ok) {
        setMessage({ text: ERROR_LABEL[result.error] ?? 'Nie udało się zrealizować zakupu.', good: false })
        if (result.error === 'insufficient_funds' || result.error === 'already_owned') await mutate()
        return
      }
      setMessage({ text: `Kupiono: ${result.itemName}. Pozostałe saldo: ${result.balance} BC.`, good: true })
      setSelected(null)
      await mutate()
    } catch {
      setMessage({ text: ERROR_LABEL.server, good: false })
    } finally {
      setBusy(false)
    }
  }


  const buyBundle = async (bundleId:string) => {
    if(busy)return
    setBusy(true);setMessage(null)
    try{
      const r=await fetch('/api/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bundleId})})
      const j=await r.json()
      if(!r.ok){setMessage({text:ERROR_LABEL[j.error]??'Nie udało się kupić zestawu.',good:false});return}
      setMessage({text:'Kupiono zestaw. Pozostałe saldo: '+j.balance+' BC.',good:true});await mutate()
    }catch{setMessage({text:ERROR_LABEL.server,good:false})}finally{setBusy(false)}
  }
  const claimCollection = async (collectionId:string) => {
    if(busy)return
    setBusy(true);setMessage(null)
    try{
      const r=await fetch('/api/market/collections/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({collectionId})})
      const j=await r.json()
      if(!r.ok){setMessage({text:j.error==='incomplete'?'Najpierw zbierz wszystkie elementy kolekcji.':'Nie udało się odebrać nagrody.',good:false});return}
      setMessage({text:'Nagroda kolekcji odebrana: +'+j.rewardBc+' BC.',good:true});await mutate()
    }catch{setMessage({text:'Błąd połączenia.',good:false})}finally{setBusy(false)}
  }

  const shown = useMemo(() => (data?.items ?? []).filter((item) => (category === 'all' || item.category === category) && (`${item.name} ${item.description}`.toLowerCase().includes(search.toLowerCase()))), [data?.items, category, search])

  if (error) return <p role="alert" className="text-sm text-destructive">Nie udało się wczytać sklepu.</p>
  if (!data) return <p role="status" className="text-sm text-muted-foreground">Ładowanie sklepu…</p>
  const chip = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-secondary'}`

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-accent/15 text-accent"><CurrencyMark type="brawlcoins" className="size-7"/></span>
          <div><p className="text-xs text-muted-foreground">Twoje saldo</p><p className="inline-flex items-center gap-2 font-heading text-2xl font-bold tabular-nums"><CurrencyMark type="brawlcoins" className="size-7"/>{data.balance} BC</p></div>
        </Card>
        <Card className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><PackageCheck className="size-6" /></span>
          <div><p className="text-xs text-muted-foreground">W kolekcji</p><p className="font-heading text-2xl font-bold tabular-nums">{data.ownedCount}</p></div>
        </Card>
        <Card className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-foreground"><ShoppingBag className="size-6" /></span>
          <div><p className="text-xs text-muted-foreground">Dostępne przedmioty</p><p className="font-heading text-2xl font-bold tabular-nums">{data.items.length}</p></div>
        </Card>
      </div>

      <label className="relative block"><span className="sr-only">Szukaj w Market</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Szukaj przedmiotów…" className="min-h-12 w-full rounded-2xl border border-border bg-card px-4 text-sm outline-none focus:border-primary" /></label>
      <div role="tablist" aria-label="Kategorie sklepu" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {CATEGORIES.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={category === item.id} className={chip(category === item.id)} onClick={() => setCategory(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      {message && (
        <div role="status" aria-live="polite" className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${message.good ? 'border-accent/40 bg-accent/10 text-accent' : 'border-destructive/40 bg-destructive/10 text-destructive'}`}>
          {message.text}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border p-10 text-center">
          <Sparkles className="mx-auto mb-2 size-8 text-muted-foreground" />
          <p className="font-heading text-lg font-semibold">Brak przedmiotów w tej kategorii</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((item) => {
            const rarity = RARITY[item.rarity]
            return (
              <li key={item.id} className="rise">
                <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card">
                  <div className={`relative flex min-h-40 items-center justify-center overflow-hidden bg-gradient-to-br from-secondary via-card to-secondary p-5 ${item.category==='profile_theme'?'p-2':''}`}>
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.name} loading="lazy" className={item.category==='profile_theme'?'h-32 w-full rounded-xl object-cover':'max-h-32 max-w-full object-contain drop-shadow-xl'} />
                    ) : (
                      <span aria-hidden className="text-7xl drop-shadow-xl">{item.emoji}</span>
                    )}
                    <span className="absolute left-3 top-3 rounded-full border px-2.5 py-1 text-[11px] font-bold" style={{ color: rarity.color, borderColor: `${rarity.color}80`, backgroundColor: `${rarity.color}1c` }}>
                      {rarity.label}
                    </span>
                    {item.owned && <span className="absolute right-3 top-3 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-accent-foreground">W kolekcji</span>}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{CATEGORY_LABEL[item.category]}</p>
                    {Object.entries(item.bonus_config??{}).length>0&&<p className="rounded-xl bg-primary/10 px-3 py-2 text-xs font-bold text-primary">Bonus: {Object.entries(item.bonus_config).map(([k,v])=>({daily:'dzienne',weekly:'tygodniowe',monthly:'miesięczne',event:'wydarzenia'}[k]??k)+' +'+v+'%').join(' · ')}</p>}
                    <h2 className="font-heading text-lg font-semibold leading-tight">{item.name}</h2>
                    <p className="min-h-10 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                    <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                      <span className="inline-flex items-center gap-1.5 font-bold text-accent"><CurrencyMark type="brawlcoins" className="size-5"/>{item.price} BC</span>
                      <button type="button" disabled={item.owned || data.balance < item.price} onClick={() => { setSelected(item); setMessage(null) }} className="min-h-11 rounded-2xl bg-primary px-4 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
                        {item.owned ? 'Kupiono' : data.balance < item.price ? 'Brak środków' : 'Kup'}
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}


      <section className="rounded-3xl border border-border bg-card p-4">
        <h2 className="mb-3 font-heading text-lg font-bold">Twoje aktywne mnożniki</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([['daily','Misje dzienne'],['weekly','Misje tygodniowe'],['monthly','Misje miesięczne'],['event','Wydarzenia i osiągnięcia']] as const).map(([key,label])=><div key={key} className="rounded-2xl bg-secondary p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="font-heading text-2xl font-bold text-primary">+{data.bonuses[key]}%</p><p className="text-[11px] text-muted-foreground">Limit +{data.bonuses.cap[key]}%</p></div>)}
        </div>
        {data.activeEvents.map(e=><p key={e.id} className="mt-3 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs"><strong>{e.name}</strong> — czasowy bonus +{e.bonus_config.event??0}% do {new Date(e.ends_at).toLocaleString('pl-PL')}</p>)}
        <p className="mt-2 text-xs text-muted-foreground">Bonusy z wyposażenia są stałe, dopóki przedmiot pozostaje założony. Bonus wydarzenia wygasa automatycznie.</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-bold">Nowości i oferty limitowane</h2>
        <div className="grid gap-3 sm:grid-cols-2">{data.items.filter(i=>i.featured||i.offer_type!=='standard').slice(0,4).map(i=><div key={i.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"><span className="text-3xl">{i.emoji}</span><div className="min-w-0 flex-1"><p className="font-semibold">{i.name}</p><p className="text-xs text-muted-foreground">{i.offer_type==='rotating'?'Rotacja tygodniowa':i.offer_type==='limited'?'Oferta limitowana':i.offer_type==='seasonal'?'Sezonowy':i.offer_type==='new'?'Nowość':'Polecane'}{(i.ends_at||i.offer_type==='rotating')?' · pozostało ':''}{(i.ends_at||i.offer_type==='rotating')&&<OfferCountdown endsAt={i.ends_at} weekly={i.offer_type==='rotating'}/>}</p></div><span className="inline-flex items-center gap-1 text-sm font-bold text-accent"><CurrencyMark type="brawlcoins" className="size-4"/>{i.price} BC</span></div>)}</div>
      </section>
      {data.bundles.length>0&&<section className="flex flex-col gap-3"><h2 className="font-heading text-xl font-bold">Zestawy</h2><div className="grid gap-3 sm:grid-cols-2">{data.bundles.map(b=><Card key={b.id} className="flex items-center gap-3"><span className="text-4xl">{b.emoji}</span><div className="min-w-0 flex-1"><h3 className="font-semibold">{b.name}</h3><p className="text-xs text-muted-foreground">{b.description} · {b.totalCount} przedmioty</p><p className="inline-flex items-center gap-1 font-bold text-accent"><CurrencyMark type="brawlcoins" className="size-4"/>{b.price} BC</p></div><button disabled={busy||!b.available||data.balance<b.price} onClick={()=>buyBundle(b.id)} className="min-h-10 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground disabled:opacity-40">{!b.available?'Część posiadana':data.balance<b.price?'Brak BC':'Kup zestaw'}</button></Card>)}</div></section>}
      {data.collections.length>0&&<section className="flex flex-col gap-3"><h2 className="font-heading text-xl font-bold">Kolekcje</h2><div className="grid gap-3 sm:grid-cols-2">{data.collections.map(col=><Card key={col.id}><div className="flex items-center gap-3"><span className="text-3xl">{col.emoji}</span><div className="min-w-0 flex-1"><h3 className="font-heading font-bold">{col.name}</h3><p className="text-xs text-muted-foreground">{col.description}</p></div><b>{col.completion}%</b></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{width:col.completion+'%'}}/></div><div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{col.ownedCount}/{col.totalCount} elementów</span><span>Nagroda: {col.reward_bc} <CurrencyMark type="brawlcoins" className="inline-block size-3.5 align-text-bottom"/> BC{col.rewardItemName?' + '+col.rewardItemName:''}</span></div><button disabled={busy||col.claimed||col.completion<100} onClick={()=>claimCollection(col.id)} className="mt-3 min-h-10 w-full rounded-xl bg-secondary px-3 text-sm font-bold disabled:opacity-40">{col.claimed?'Nagroda odebrana':col.completion===100?'Odbierz nagrodę':'Zbieraj dalej'}</button></Card>)}</div></section>}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setSelected(null) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="market-confirm-title" className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl">
            <h2 id="market-confirm-title" className="font-heading text-xl font-bold">Potwierdź zakup</h2>
            <div className="mt-4 flex items-center gap-4 rounded-2xl bg-secondary p-3">{selected.image_url?<img src={selected.image_url} alt={selected.name} className="size-20 rounded-xl object-contain"/>:<span className="flex size-20 items-center justify-center text-5xl">{selected.emoji}</span>}<div className="min-w-0"><p className="font-bold">{selected.name}</p><p className="text-xs text-muted-foreground">{CATEGORY_LABEL[selected.category]} · {RARITY[selected.rarity].label}</p>{Object.keys(selected.bonus_config??{}).length>0&&<p className="mt-1 text-xs font-bold text-primary">Bonus: {Object.entries(selected.bonus_config).map(([k,v])=>k+' +'+v+'%').join(' · ')}</p>}</div></div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Czy na pewno chcesz kupić <strong className="text-foreground">{selected.name}</strong> za <strong className="inline-flex items-center gap-1 text-accent"><CurrencyMark type="brawlcoins" className="size-4"/>{selected.price} BC</strong>?</p>
            <p className="mt-2 text-sm text-muted-foreground">Po zakupie pozostanie Ci {data.balance - selected.price} <CurrencyMark type="brawlcoins" className="inline-block size-4 align-text-bottom"/> BC. Przedmiotu nie można kupić ponownie.</p>
            <div className="mt-6 flex gap-2">
              <button type="button" disabled={busy} onClick={() => setSelected(null)} className="min-h-11 flex-1 rounded-2xl bg-secondary px-4 text-sm font-semibold disabled:opacity-50">Anuluj</button>
              <button type="button" disabled={busy} onClick={buy} className="min-h-11 flex-1 rounded-2xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy ? 'Kupowanie…' : 'Potwierdź zakup'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export function MarketView() {
  return <AuthGate reason="BrawlDaily Market jest dostępny po zalogowaniu.">{() => <MarketInner />}</AuthGate>
}
