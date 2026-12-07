import 'server-only'
import { pool } from '@/lib/db'

let ready: Promise<void> | null = null

export const SITE_ASSET_KEYS = ['brawlcoins', 'xp', 'logo'] as const
export type SiteAssetKey = typeof SITE_ASSET_KEYS[number]

export const DEFAULT_SITE_ASSETS: Record<SiteAssetKey, string | null> = {
  brawlcoins: null,
  xp: null,
  logo: null,
}

export async function ensureSiteAssetsSchema() {
  if (!ready) ready = pool.query(`
    CREATE TABLE IF NOT EXISTS site_assets (
      asset_key text PRIMARY KEY CHECK (asset_key IN ('brawlcoins','xp','logo')),
      data_url text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `).then(() => undefined)
  return ready
}

export async function getSiteAssets() {
  await ensureSiteAssetsSchema()
  const result = await pool.query('SELECT asset_key,data_url FROM site_assets')
  const assets = { ...DEFAULT_SITE_ASSETS }
  for (const row of result.rows) {
    if (SITE_ASSET_KEYS.includes(row.asset_key)) assets[row.asset_key as SiteAssetKey] = row.data_url
  }
  return assets
}
