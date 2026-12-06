import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'
import { bsFetch } from '@/lib/brawlstars'

let ready: Promise<unknown> | null = null
function ensureColumn() {
  ready ??= pool.query('ALTER TABLE linked_accounts ADD COLUMN IF NOT EXISTS verify_icon integer')
  return ready
}

async function currentIcon(tag: string) {
  const r = await bsFetch<{ icon?: { id?: number } }>(`/players/%23${tag}`)
  if (!r.ok) return null
  return r.data.icon?.id ?? null
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  const userId = session?.user?.id
  if (!userId) return Response.json({ error: 'auth' }, { status: 401 })
  const { action } = (await req.json().catch(() => ({}))) as { action?: string }
  await ensureColumn()

  const row = (await pool.query('SELECT tag, status, verify_icon FROM linked_accounts WHERE "userId"=$1', [userId])).rows[0]
  if (!row) return Response.json({ error: 'not_linked' }, { status: 400 })

  const icon = await currentIcon(row.tag)
  if (icon == null) return Response.json({ error: 'unavailable' }, { status: 503 })

  if (action === 'start') {
    await pool.query(`UPDATE linked_accounts SET verify_icon=$2, status='pending' WHERE "userId"=$1`, [userId, icon])
    return Response.json({ status: 'pending' })
  }

  if (action === 'check') {
    if (row.status !== 'pending' || row.verify_icon == null) return Response.json({ error: 'not_started' }, { status: 400 })
    if (icon === row.verify_icon) return Response.json({ status: 'pending', changed: false })
    await pool.query(`UPDATE linked_accounts SET status='verified' WHERE "userId"=$1`, [userId])
    return Response.json({ status: 'verified', changed: true })
  }

  return Response.json({ error: 'invalid' }, { status: 400 })
}
