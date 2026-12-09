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
import { getSiteAssets } from '@/lib/server/site-assets'
import { TesterBanner } from '@/components/tester-banner'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const user=await getUser()
  const siteAssets=await getSiteAssets()
  let themeImage:string|null=null
  let hasLinkedAccount=false
  if(user){
    const linked=await pool.query('SELECT 1 FROM linked_accounts WHERE "userId"=$1',[user.id])
    hasLinkedAccount=Boolean(linked.rows[0])
    await ensureMarketSchema()
    const theme=await pool.query(`SELECT i.image_url FROM market_loadouts l JOIN market_items i ON i.id=l.profile_theme_id AND i.category='profile_theme' WHERE l.user_id=$1`,[user.id])
    themeImage=theme.rows[0]?.image_url??null
  }
  return (
    <div className="flex flex-col gap-6">
      <TesterBanner />
      <section className="rise relative overflow-hidden bd-hero rounded-[2rem] border border-border bg-gradient-to-br from-secondary via-card to-secondary bg-cover bg-center p-6 text-center shadow-[0_24px_70px_-42px_rgba(124,140,255,.55)] sm:p-12" style={themeImage?{backgroundImage:`linear-gradient(180deg,rgba(8,10,20,.78),rgba(8,10,20,.58)),url("${themeImage}")`}:undefined}>
        <div className="bd-hero-stars" aria-hidden="true"><div className="bd-hero-star-pattern">{Array.from({length:24},(_,row)=><div key={row} className="bd-hero-star-row">{Array.from({length:44},(_,col)=><span key={`${row}-${col}`} className="bd-hero-star-tile">{siteAssets.hero_stars?<img src={siteAssets.hero_stars} alt="" />:'✦'}</span>)}</div>)}</div></div>
        <p className={`mb-3 inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-4 py-1.5 text-xs font-extrabold tracking-[.18em] uppercase ${themeImage?"text-white/80":"text-accent"}`}>Codzienne misje</p>
        <BrandMark className="mx-auto mb-4 size-24 rounded-[25%] border-[3px] border-black object-cover shadow-[0_12px_30px_rgba(0,0,0,.3)] transition-transform duration-500 hover:rotate-3 hover:scale-105 sm:size-28" />
        <h1 className={`font-heading text-4xl font-extrabold tracking-tight text-balance drop-shadow-sm sm:text-6xl ${themeImage?"text-white":"text-foreground"}`}>BrawlDaily</h1>
        <p className={`mx-auto mt-4 max-w-xl text-base leading-relaxed text-pretty sm:text-lg ${themeImage?"text-white/85":"text-muted-foreground"}`}>
          Misje, osiągnięcia, rankingi i punkty BrawlCoins dla graczy Brawl Stars.
        </p>
        <div className="mt-7 flex justify-center">
          <div className="rounded-3xl border border-white/15 bg-background/65 px-7 py-4 shadow-xl backdrop-blur-md">
            <ResetCountdown />
          </div>
        </div>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/missions" className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-6 font-extrabold text-white bd-white-stroke shadow-lg shadow-primary/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl">
            Katalog misji <ArrowRight className="size-4" aria-hidden />
          </Link>
          {!hasLinkedAccount && <Link href="/connect" className="inline-flex min-h-12 items-center rounded-2xl border border-border bg-secondary/80 px-6 font-bold backdrop-blur transition-all duration-200 hover:-translate-y-0.5 hover:bg-secondary">Połącz konto</Link>}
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
