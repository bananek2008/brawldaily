import { BrandMark } from '@/components/brand-mark'
import { TesterBanner } from '@/components/tester-banner'
import { getSiteAssets } from '@/lib/server/site-assets'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const siteAssets = await getSiteAssets()

  return (
    <div className="flex flex-col gap-5">
      <TesterBanner />
      <section className="bd-hero bd-home-hero relative isolate flex min-h-[min(70vh,42rem)] flex-col items-center justify-center overflow-hidden rounded-[2rem] border p-7 text-center shadow-2xl sm:p-12">
        <div
          className="bd-hero-star-field"
          aria-hidden="true"
          style={siteAssets.hero_stars ? { backgroundImage: `url("${siteAssets.hero_stars}")` } : undefined}
        />
        <BrandMark src={siteAssets.logo} className="bd-home-logo relative z-10 size-40 rounded-[25%] border-[3px] border-black object-cover shadow-[0_16px_44px_rgba(0,0,0,.4)] sm:size-48" />
        <p className="relative z-10 mx-auto mt-7 max-w-lg text-base font-semibold leading-relaxed text-white/90 sm:text-lg">
          Wykonuj wyzwania Brawl Stars, zdobywaj BrawlCoins i rozwijaj swój profil.
        </p>
      </section>
    </div>
  )
}
