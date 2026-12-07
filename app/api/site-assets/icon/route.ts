import { getSiteAssets } from '@/lib/server/site-assets'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const logo = (await getSiteAssets()).logo
  if (!logo) return Response.redirect(new URL('/icon.svg', req.url))
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(logo)
  if (!match) return Response.redirect(new URL('/icon.svg', req.url))
  const type = match[1] === 'jpeg' ? 'image/jpeg' : `image/${match[1]}`
  return new Response(Buffer.from(match[2], 'base64'), { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } })
}
