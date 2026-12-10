import type { Metadata, Viewport } from 'next'
import { Baloo_2 } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SettingsProvider } from '@/components/settings-provider'
import { AppShell } from '@/components/app-shell'
import { LanguageTranslator } from '@/components/language-translator'
import { getUser, isAdminEmail, isTesterUser } from '@/lib/server/session'
import { pool } from '@/lib/db'
import './globals.css'

let screenLockSchema: Promise<void> | null = null
async function getInitialTesterLock() {
  if (!screenLockSchema) screenLockSchema = pool.query(`CREATE TABLE IF NOT EXISTS tester_screen_lock (id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1), enabled boolean NOT NULL DEFAULT false, image_data_url text, heading text NOT NULL DEFAULT 'We will be back soon', message text NOT NULL DEFAULT 'The application is currently being updated.', ends_at timestamptz NOT NULL DEFAULT now() + interval '1 day', updated_at timestamptz NOT NULL DEFAULT now())`).then(() => undefined).catch(error => { screenLockSchema = null; throw error })
  await screenLockSchema
  await pool.query("UPDATE tester_screen_lock SET heading='Wrócimy wkrótce' WHERE heading='We will be back soon'")
  await pool.query("UPDATE tester_screen_lock SET message='Aplikacja jest obecnie aktualizowana.' WHERE message='The application is currently being updated.'")
  const result = await pool.query('SELECT enabled,image_data_url,heading,message,ends_at FROM tester_screen_lock WHERE id=1')
  const row = result.rows[0]
  return row ? { enabled: Boolean(row.enabled), imageDataUrl: row.image_data_url as string | null, heading: String(row.heading), message: String(row.message), endsAt: new Date(row.ends_at).toISOString() } : { enabled: false, imageDataUrl: null, heading: 'We will be back soon', message: '', endsAt: new Date(Date.now()+86400000).toISOString() }
}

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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser()
  const isAdmin = Boolean(user && isAdminEmail(user.email))
  const testerStatus = user && !isAdmin ? await isTesterUser(user.id) : null
  const isTester = Boolean(testerStatus?.tester)
  const initialScreenLock = isTester ? await getInitialTesterLock() : null
  return (
    <html lang="en" className={`dark bg-background ${baloo.variable}`} suppressHydrationWarning>
      <body>
        <SettingsProvider>
          <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
            Przejdź do treści
          </a>
          <AppShell isTester={isTester} isAdmin={isAdmin} initialScreenLock={initialScreenLock}>{children}</AppShell>
          <LanguageTranslator />
        </SettingsProvider>
        <Analytics />
      </body>
    </html>
  )
}
