import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ResetCountdown } from '@/components/reset-countdown'
import { Dashboard } from '@/components/dashboard'
import { BrandMark } from '@/components/brand-mark'
import { MISSIONS } from '@/lib/missions'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { getUser } from '@/lib/server/session'
import { pool } from '@/lib/db'
import { ensureMarketSchema } from '@/lib/server/market'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const user=await getUser()
  let themeImage:string|null=null
  if(user){
    await ensureMarketSchema()
    const theme=await pool.query(`SELECT i.image_url FROM market_loadouts l JOIN market_items i ON i.id=l.profile_theme_id AND i.category='profile_theme' WHERE l.user_id=$1`,[user.id])
    themeImage=theme.rows[0]?.image_url??null
  }
  return (
    <div className="flex flex-col gap-6">
      <section className="rise relative overflow-hidden rounded-[2rem] border border-border bg-gradient-to-b from-secondary to-card bg-cover bg-center p-6 text-center sm:p-10" style={themeImage?{backgroundImage:`linear-gradient(180deg,rgba(8,10,20,.78),rgba(8,10,20,.58)),url("${themeImage}")`}:undefined}>
        <p className={`mb-2 text-sm font-bold tracking-wider uppercase ${themeImage?"text-white/80":"text-accent"}`}>Codzienne misje</p>
        <BrandMark className="mx-auto mb-3 size-24 rounded-[22%] border-[3px] border-black object-cover sm:size-28" />\n        <h1 className={`font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl ${themeImage?"text-white":"text-foreground"}`}>BrawlDaily</h1>
        <p className={`mx-auto mt-3 max-w-xl leading-relaxed text-pretty ${themeImage?"text-white/85":"text-muted-foreground"}`}>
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
