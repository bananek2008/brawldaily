'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { AuthGate } from './auth-gate'
import { BCAmount, Card } from './ui-bits'
import { fetcher } from './use-api'
import { CurrencyMark } from './currency-mark'

type Entry = { id: string; amount: number; reason: string; source_type: string; balance_after: number; actor: string; created_at: string }

function WalletInner() {
  const [offset, setOffset] = useState(0)
  const { data, error } = useSWR<any>(`/api/wallet?offset=${offset}`, fetcher)
  if (error) return <p role="alert" className="text-sm text-destructive">Nie udało się wczytać portfela.</p>
  if (!data) return <p role="status" className="text-sm text-muted-foreground">Ładowanie…</p>
  const entries: Entry[] = data.entries
  const fmt = (s: string) => new Date(s).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw', dateStyle: 'short', timeStyle: 'short' })
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><p className="text-sm text-muted-foreground">Saldo</p><p className="font-heading text-3xl font-semibold tabular-nums"><span className="inline-flex items-center gap-2"><CurrencyMark type="brawlcoins" className="size-7"/>{data.balance} BC</span></p></Card>
        <Card><p className="text-sm text-muted-foreground">Zdobyte łącznie</p><p className="font-heading text-3xl font-semibold tabular-nums"><span className="inline-flex items-center gap-2"><CurrencyMark type="brawlcoins" className="size-7"/>{data.earned} BC</span></p></Card>
        <Card><p className="text-sm text-muted-foreground">Dzisiejszy limit misji</p><p className="font-heading text-3xl font-semibold tabular-nums">{data.todayEarned}/{data.dailyCap}</p></Card>
      </div>
      <Card>
        <h2 className="mb-3 font-heading text-lg font-semibold">Historia transakcji</h2>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Brak transakcji. Ukończ misję i odbierz nagrodę, aby zobaczyć pierwszy wpis.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <caption className="sr-only">Księga transakcji BrawlCoins (tylko dopisywana)</caption>
              <thead className="text-muted-foreground"><tr><th scope="col" className="py-2 pr-3">Data</th><th scope="col" className="py-2 pr-3">Powód</th><th scope="col" className="py-2 pr-3">Kwota</th><th scope="col" className="py-2">Saldo po</th></tr></thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-t border-border">
                    <td className="py-2 pr-3 whitespace-nowrap">{fmt(e.created_at)}</td>
                    <td className="py-2 pr-3">{e.reason}{e.source_type === 'admin' && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs">korekta</span>}</td>
                    <td className={`py-2 pr-3 font-bold tabular-nums ${e.amount < 0 ? 'text-destructive' : 'text-accent'}`}>{e.amount > 0 ? '+' : ''}{e.amount}</td>
                    <td className="py-2 tabular-nums">{e.balance_after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between">
          <button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 25))} className="min-h-11 rounded-2xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40">Nowsze</button>
          <span className="text-sm text-muted-foreground">Wpisów: {data.total}</span>
          <button disabled={offset + 25 >= data.total} onClick={() => setOffset(offset + 25)} className="min-h-11 rounded-2xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40">Starsze</button>
        </div>
      </Card>
      <p className="text-xs text-muted-foreground">BrawlCoins to punkty BrawlDaily bez wartości pieniężnej. Nie da się ich wymienić ani przenieść do Brawl Stars. <BCAmount amount={0} /> nie jest walutą gry.</p>
    </div>
  )
}

export function WalletView() {
  return <AuthGate reason="Portfel BrawlCoins jest powiązany z Twoim kontem.">{() => <WalletInner />}</AuthGate>
}
