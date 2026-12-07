import { json } from '@/lib/server/api'
import { getSiteAssets } from '@/lib/server/site-assets'

export const dynamic = 'force-dynamic'

export async function GET() {
  return json({ assets: await getSiteAssets() }, 200, { 'Cache-Control': 'no-store' })
}
