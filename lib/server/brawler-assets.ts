import 'server-only'
import { pool } from '@/lib/db'

let ready: Promise<void> | null = null

export type BrawlerAsset = { asset_key: string; emoji: string; image_data_url: string | null; label: string | null }

export async function ensureBrawlerAssetsSchema() {
  if (!ready) ready = pool.query(`
    CREATE TABLE IF NOT EXISTS brawler_assets (
      asset_key text PRIMARY KEY,
      emoji text NOT NULL DEFAULT '⭐',
      image_data_url text,
      label text,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `).then(() => undefined)
  return ready
}

export async function getBrawlerAssetMap(keys?: string[]) {
  await ensureBrawlerAssetsSchema()
  const result = keys ? (keys.length ? await pool.query('SELECT asset_key,emoji,image_data_url,label FROM brawler_assets WHERE asset_key = ANY($1::text[])', [keys]) : { rows: [] }) : await pool.query('SELECT asset_key,emoji,image_data_url,label FROM brawler_assets')
  return Object.fromEntries(result.rows.map((row: BrawlerAsset) => [row.asset_key, row]))
}
