import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'
import { ensureSiteAssetsSchema, SITE_ASSET_KEYS, type SiteAssetKey } from '@/lib/server/site-assets'

export async function POST(req: Request) {
  const user = await getUser()
  if (!user || !isAdminEmail(user.email)) return json({ error: 'forbidden' }, 403)
  const input = await body<{ key?: string; dataUrl?: string | null }>(req)
  if (!SITE_ASSET_KEYS.includes(input.key as SiteAssetKey)) return json({ error: 'invalid_asset' }, 400)
  const key = input.key as SiteAssetKey
  const dataUrl = input.dataUrl ?? ''
  if (dataUrl && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(dataUrl) || dataUrl.length > 1_300_000)) {
    return json({ error: 'invalid_image' }, 400)
  }
  await ensureSiteAssetsSchema()
  if (dataUrl) {
    await pool.query(`INSERT INTO site_assets(asset_key,data_url) VALUES($1,$2)
      ON CONFLICT(asset_key) DO UPDATE SET data_url=EXCLUDED.data_url,updated_at=now()`, [key, dataUrl])
  } else {
    await pool.query('DELETE FROM site_assets WHERE asset_key=$1', [key])
  }
  await audit(user.email, 'site_asset_update', { key, reset: !dataUrl })
  return json({ ok: true })
}
