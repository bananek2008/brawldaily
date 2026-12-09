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
      <section
        className="bd-home-hero rise"
        style={themeImage ? { backgroundImage: `linear-gradient(100deg, rgba(7,15,29,.94), rgba(7,15,29,.74)), url("${themeImage}")` } : undefined}
      >
        <div className="bd-home-copy">
          <p className="bd-eyebrow">Twoje centrum Brawl Stars</p>
          <div className="flex items-center gap-4">
            <BrandMark className="size-16 shrink-0 rounded-2xl border border-white/15 object-cover shadow-lg sm:size-20" />
            <div className="min-w-0">
              <h1 className="font-heading text-4xl font-extrabold tracking-tight text-white sm:text-5xl">BrawlDaily</h1>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
                Codzienne misje, osiągnięcia i BrawlCoins. Wszystko, co ważne dla Twojego progresu, w jednym miejscu.
              </p>
            </div>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/missions" className="bd-button-primary inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-bold">
              Przeglądaj misje <ArrowRight className="size-4" aria-hidden />
            </Link>
            {!hasLinkedAccount && <Link href="/connect" className="bd-button-secondary inline-flex min-h-12 items-center rounded-xl px-5 font-semibold">Połącz konto</Link>}
          </div>
        </div>
        <aside className="bd-reset-panel">
          <span className="bd-eyebrow">Nowy dzień, nowe wyzwania</span>
          <h2 className="mt-2 font-heading text-xl font-bold text-white">Reset misji</h2>
          <div className="mt-4"><ResetCountdown /></div>
          <p className="mt-3 text-xs leading-relaxed text-white/60">Sprawdź postęp i odbierz nagrody, gdy tylko ukończysz zadania.</p>
        </aside>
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
