import { headers } from 'next/headers'
import { eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { linkedAccounts } from '@/lib/db/schema'
import { lookupPlayer } from '@/lib/brawlstars'
import { syncAccount } from '@/lib/server/engine'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user?.id ?? null
}

export async function GET() {
  const userId = await getUserId()
  if (!userId) return Response.json({ authenticated: false, linked: null })
  const [row] = await db.select().from(linkedAccounts).where(eq(linkedAccounts.userId, userId))
  return Response.json({ authenticated: true, linked: row ?? null })
}

export async function POST(req: Request) {
  const userId = await getUserId()
  if (!userId) return Response.json({ error: 'auth' }, { status: 401 })

  const body = (await req.json().catch(() => ({}))) as { tag?: unknown }
  if (typeof body.tag !== 'string') return Response.json({ error: 'invalid' }, { status: 400 })

  const result = await lookupPlayer(body.tag)
  if (!result.ok) {
    const status = { invalid: 400, not_found: 404, rate_limited: 429, unavailable: 503 }[result.reason]
    return Response.json({ error: result.reason }, { status })
  }

  const p = result.player
  const values = {
    tag: p.tag,
    name: p.name,
    trophies: p.trophies,
    expLevel: p.expLevel,
    clubName: p.clubName,
    status: 'unverified',
    refreshedAt: new Date(),
  }
  const [row] = await db
    .insert(linkedAccounts)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: linkedAccounts.userId, set: { ...values, linkedAt: new Date() } })
    .returning()
  await syncAccount(userId, true).catch((e) => console.error('[connect] initial sync failed', e))
  return Response.json({ linked: row })
}

export async function DELETE() {
  const userId = await getUserId()
  if (!userId) return Response.json({ error: 'auth' }, { status: 401 })
  await db.delete(linkedAccounts).where(eq(linkedAccounts.userId, userId))
  return Response.json({ linked: null })
}
