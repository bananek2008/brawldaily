import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ResetCountdown } from '@/components/reset-countdown'
import { Dashboard } from '@/components/dashboard'
import { MISSIONS } from '@/lib/missions'
import { ACHIEVEMENTS } from '@/lib/achievements'

export default async function Home() {
  return (
    <div className="flex flex-col gap-6">
      <section className="rise relative overflow-hidden rounded-[2rem] border border-border bg-gradient-to-b from-secondary to-card p-6 text-center sm:p-10">
        <p className="mb-2 text-sm font-bold tracking-wider text-accent uppercase">Codzienne misje <span aria-hidden>⭐</span></p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">BrawlDaily ⭐</h1>
        <p className="mx-auto mt-3 max-w-xl leading-relaxed text-pretty text-muted-foreground">
          Misje, osiągnięcia, rankingi i punkty BrawlCoins dla graczy Brawl Stars.
        </p>
        <div className="mt-6 flex justify-center">
          <div className="rounded-3xl border border-border bg-background/60 px-6 py-4">
            <ResetCountdown />
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/missions" className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">
            Katalog misji <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/connect" className="inline-flex min-h-12 items-center rounded-2xl bg-secondary px-5 font-bold">
            Połącz konto
          </Link>
        </div>
      </section>

      <Dashboard />

      <section className="rise grid gap-3 sm:grid-cols-3">
        {[
          { v: MISSIONS.length, l: 'misji', h: '/missions' },
          { v: ACHIEVEMENTS.length, l: 'osiągnięć', h: '/achievements' },
          { v: 5, l: 'kategorii cykli', h: '/missions' },
        ].map((s) => (
          <Link key={s.l} href={s.h} className="rounded-3xl border border-border bg-card p-5 hover:bg-secondary">
            <p className="font-heading text-3xl font-semibold">{s.v}</p>
            <p className="text-sm text-muted-foreground">{s.l}</p>
          </Link>
        ))}
      </section>
    </div>
  )
}
