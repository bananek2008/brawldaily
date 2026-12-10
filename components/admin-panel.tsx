'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Card } from './ui-bits'
import { MarketAdminPanel } from './market-admin-panel'
import { RewardsAdmin } from './rewards-admin'
import { RewardsTestAdmin } from './rewards-test-admin'
import { SeasonsAdmin } from './seasons-admin'
import { SiteAssetsAdmin } from './site-assets-admin'
import { TestersAdmin } from './testers-admin'
import { BrawlersAdminPanel } from './brawlers-admin-panel'
import { SiteBuilder } from './site-builder'
import { ScreenLockAdmin } from './screen-lock-admin'
import { fetcher, send, useMe } from './use-api'
import { MISSIONS } from '@/lib/missions'
import { CustomSelect } from './custom-select'
import Link from 'next/link'

const input = 'h-11 w-full rounded-xl border border-input bg-background px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function AdminPanel() {
  const { data: me, isLoading } = useMe()
  const { data, mutate, error } = useSWR<any>(me?.isAdmin ? '/api/admin' : null, fetcher)
  const [note, setNote] = useState('')
  const [tab, setTab] = useState('page-editor')
  const [adj, setAdj] = useState({ username: '', amount: '', reason: '' })
  const [missionId, setMissionId] = useState(MISSIONS[0].id)
  const [active, setActive] = useState(true)
  const [bc, setBc] = useState('')

  async function act(body: object, ok = 'Zapisano.') {
    const r = await send<any>('/api/admin', 'POST', body)
    setNote(r.ok ? ok : `Błąd: ${r.data.error ?? r.status}`)
    void mutate()
  }

  if (isLoading) return <p role="status" className="text-sm text-muted-foreground">Ładowanie…</p>
  if (!me?.authenticated) return <Card><p className="text-sm">Zaloguj się kontem administratora. <Link className="font-semibold text-primary underline" href="/sign-in">Logowanie</Link></p></Card>
  if (!me.isAdmin) return <Card><h2 className="font-heading text-lg font-semibold">Brak dostępu</h2><p className="mt-1 text-sm text-muted-foreground">To konto nie ma roli administratora. Role są nadawane po stronie serwera na podstawie zmiennej ADMIN_EMAILS.</p></Card>
  if (error || !data) return <p role="status" className="text-sm text-muted-foreground">Ładowanie panelu…</p>

  const c = data.counts
  const tabs = [['page-editor','Edytor Strony'],['screen-lock','Blokada Ekranu'],['overview','Przegląd'],['rewards','Dropy i Boxy'],['reward-tests','Testy nagród'],['testers','Testerzy'],['seasons','Karnet'],['missions','Misje'],['currencies','Waluty'],['branding','Wygląd i grafiki'],['effects','Efekty strony'],['brawlers','Zadymiarze'],['economy','Ekonomia BC'],['reports','Zgłoszenia'],['audit','Dziennik'],['market','Panel rynku']]
  return (
    <div data-no-translate="true" className="flex flex-col gap-4">
      <nav aria-label="Sekcje panelu administratora" className="flex gap-2 overflow-x-auto pb-1">{tabs.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={tab===id} onClick={()=>setTab(id)} className={`min-h-11 shrink-0 rounded-xl border px-4 text-sm font-semibold ${tab===id?'border-primary bg-primary text-primary-foreground':'border-border bg-card'}`}>{label}</button>)}</nav>
      {tab==='rewards'&&<RewardsAdmin/>}
      {tab==='reward-tests'&&<RewardsTestAdmin/>}
      {tab==='testers'&&<TestersAdmin/>}
      {tab==='market'&&<MarketAdminPanel/>}
      {tab==='seasons'&&<SeasonsAdmin/>}
      {tab==='currencies'&&<SiteAssetsAdmin mode="currencies"/>}
      {tab==='branding'&&<SiteAssetsAdmin mode="branding"/>}
      {tab==='effects'&&<SiteAssetsAdmin mode="effects"/>}
      {tab==='brawlers'&&<BrawlersAdminPanel/>}
      {tab==='page-editor'&&<SiteBuilder onExit={()=>setTab('overview')}/>}
      {tab==='screen-lock'&&<ScreenLockAdmin/>}
      {tab!=='market'&&tab!=='seasons'&&tab!=='currencies'&&tab!=='branding'&&tab!=='effects'&&tab!=='brawlers'&&tab!=='page-editor'&&tab!=='screen-lock'&&tab!=='rewards'&&tab!=='reward-tests'&&<>
      <p role="status" className="text-sm text-accent">{note}</p>
      {tab==='overview'&&<div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[['Użytkownicy', c.users], ['Testerzy', c.testers], ['Połączone konta', c.linked], ['Odebrane misje', c.claims], ['BC wydane', c.issued], ['Otwarte zgłoszenia', c.open_reports]].map(([l, v]) => <Card key={String(l)}><p className="text-xs text-muted-foreground">{l}</p><p className="font-heading text-2xl font-semibold tabular-nums">{v}</p></Card>)}
      </div>}
      {tab==='missions'&&<Card>
        <h2 className="mb-3 font-heading text-lg font-semibold">Konfiguracja misji</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <CustomSelect ariaLabel="Misja" value={missionId} onChange={setMissionId} options={MISSIONS.map((m) => ({ value: m.id, label: `${m.code} · ${m.title}` }))} className={`${input} sm:col-span-2`} />
          <input aria-label="Nadpisana nagroda BC (puste = domyślna)" placeholder="Nagroda BC (opcjonalnie)" value={bc} onChange={(e) => setBc(e.target.value)} className={input} inputMode="numeric" />
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5" /> Aktywna</label>
        </div>
        <button onClick={() => act({ action: 'mission_config', missionId, active, bc: bc === '' ? null : bc })} className="mt-3 min-h-11 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Zapisz konfigurację</button>
        {data.config.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Nadpisane: {data.config.map((x: any) => `${x.mission_id}${x.active ? '' : ' (wył.)'}${x.bc_override != null ? ` ${x.bc_override}BC` : ''}`).join(', ')}</p>}
      </Card>}
      {tab==='economy'&&<Card>
        <h2 className="mb-1 font-heading text-lg font-semibold">Korekta salda BC</h2>
        <p className="mb-3 text-xs text-muted-foreground">Powstaje nowy wpis w księdze (typ „korekta”). Nie wpływa na rankingi ani statystyki zdobytych BC.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <input aria-label="Nazwa użytkownika" placeholder="nazwa_użytkownika" value={adj.username} onChange={(e) => setAdj({ ...adj, username: e.target.value })} className={input} />
          <input aria-label="Kwota (ujemna zmniejsza)" placeholder="Kwota, np. -50" value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} className={input} />
          <input aria-label="Powód" placeholder="Powód (min. 5 znaków)" value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} className={input} />
        </div>
        <button onClick={() => { if (confirm(`Zastosować korektę ${adj.amount} BC dla ${adj.username}?`)) void act({ action: 'adjust_bc', ...adj }, 'Korekta zapisana w księdze.') }} className="mt-3 min-h-11 rounded-2xl bg-secondary px-5 font-bold">Zastosuj korektę</button>
      </Card>}
      {tab==='reports'&&<Card>
        <h2 className="mb-3 font-heading text-lg font-semibold">Kolejka zgłoszeń</h2>
        <ul className="flex flex-col gap-2">
          {data.reports.length === 0 && <li className="text-sm text-muted-foreground">Brak zgłoszeń.</li>}
          {data.reports.map((r: any) => (
            <li key={r.id} className="rounded-2xl bg-secondary p-3 text-sm"><p className="font-semibold">#{r.id} · {r.target_type} · {r.target_id} · {r.status}</p><p className="text-muted-foreground">{r.reason}</p>
              {r.status === 'open' && <div className="mt-2 flex gap-2"><button className="min-h-11 rounded-xl bg-card px-3 font-semibold" onClick={() => act({ action: 'resolve_report', id: r.id, status: 'actioned', resolution: 'Zgłoszenie uwzględnione.' })}>Uwzględnij</button><button className="min-h-11 rounded-xl bg-card px-3 font-semibold" onClick={() => act({ action: 'resolve_report', id: r.id, status: 'dismissed', resolution: 'Brak naruszenia.' })}>Odrzuć</button></div>}
            </li>
          ))}
        </ul>
      </Card>}
      {tab==='audit'&&<Card>
        <h2 className="mb-3 font-heading text-lg font-semibold">Dziennik audytu</h2>
        <ul className="flex flex-col gap-1 text-xs">{data.log.map((l: any, i: number) => <li key={i}><span className="text-muted-foreground">{new Date(l.created_at).toLocaleString('pl-PL')}</span> · {l.actor} · <strong>{l.action}</strong> · {JSON.stringify(l.meta)}</li>)}</ul>
      </Card>}
      </>}
    </div>
  )
}
