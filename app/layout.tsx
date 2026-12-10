import type { Metadata, Viewport } from 'next'
import { Baloo_2 } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SettingsProvider } from '@/components/settings-provider'
import { AppShell } from '@/components/app-shell'
import { LanguageTranslator } from '@/components/language-translator'
import './globals.css'

// TYPOGRAPHY LOCK: Baloo 2 is the site-wide font. Do not replace it unless the site owner explicitly requests another font.
const baloo = Baloo_2({ subsets: ['latin', 'latin-ext'], variable: '--font-bd-baloo', weight: ['400', '500', '600', '700', '800'] })

export const metadata: Metadata = {
  title: { default: 'BrawlDaily — codzienne misje i BrawlCoins', template: '%s · BrawlDaily' },
  description: 'Codzienne misje, osiągnięcia, rankingi i punkty BrawlCoins dla graczy Brawl Stars.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/api/site-assets/icon' },
}

export const viewport: Viewport = {
  themeColor: '#100b19',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark bg-background ${baloo.variable}`} suppressHydrationWarning>
      <body>
        <SettingsProvider>
          <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
            Przejdź do treści
          </a>
          <AppShell>{children}</AppShell>
          <LanguageTranslator />
        </SettingsProvider>
        <Analytics />
      </body>
    </html>
  )
}
