import { BrandMark } from '@/components/brand-mark'
import { TesterBanner } from '@/components/tester-banner'
import { getSiteAssets } from '@/lib/server/site-assets'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const siteAssets = await getSiteAssets()

  return (
    <div data-editor-id="home.root" className="flex flex-col gap-5">
      <div data-editor-id="home.tester"><TesterBanner /></div>
      <section data-editor-id="home.hero" className="bd-hero bd-home-hero relative isolate flex min-h-[min(58vh,35rem)] flex-col items-center justify-center overflow-hidden rounded-[2rem] border p-7 text-center shadow-2xl sm:p-12">
        <div data-editor-id="home.background" className={`bd-hero-star-field${siteAssets.hero_stars ? " has-custom" : ""}`} aria-hidden="true" style={siteAssets.hero_stars ? { backgroundImage: `url("${siteAssets.hero_stars}")` } : undefined} />
        <BrandMark data-editor-id="home.logo" src={siteAssets.logo} className="bd-home-logo relative z-10 size-44 rounded-[25%] border-[3px] border-black object-cover shadow-[0_16px_44px_rgba(0,0,0,.4)] sm:size-56" />
        <div data-editor-id="home.description.frame" className="bd-hero-copy-frame relative z-10 mx-auto mt-7 max-w-xl">
          <p data-editor-id="home.description" data-editor-text="true" className="text-base font-semibold leading-relaxed text-white/90 sm:text-lg">
            Podejmuj codzienne wyzwania, rozwijaj swoje statystyki i odbieraj BrawlCoins za aktywność. Łącz konto Brawl Stars, realizuj kolejne cele i buduj swoją pozycję w społeczności BrawlDaily.
          </p>
        </div>
      </section>
    </div>
  )
}
