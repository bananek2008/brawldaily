import { auth } from '@/lib/auth'
import { toNextJsHandler } from 'better-auth/next-js'
import { pool } from '@/lib/db'
import { ensureTesterSchema, isAdminEmail, isPrelaunch } from '@/lib/server/session'

const handlers = toNextJsHandler(auth)
export const GET = handlers.GET

export async function POST(req: Request) {
  if (isPrelaunch()) {
    const url = new URL(req.url)
    if (url.pathname.endsWith('/sign-up/email')) {
      return Response.json({ error: 'registration_closed_until_launch' }, { status: 403 })
    }
    if (url.pathname.endsWith('/sign-in/email')) {
      const payload = await req.clone().json().catch(() => ({})) as { email?: string }
      const email = String(payload.email ?? '').trim().toLowerCase()
      if (!email || !isAdminEmail(email)) {
        await ensureTesterSchema()
        const allowed = await pool.query('SELECT 1 FROM tester_accounts WHERE lower(email)=lower($1)', [email])
        if (!allowed.rowCount) return Response.json({ error: 'prelaunch_access_restricted' }, { status: 403 })
      }
    }
  }
  return handlers.POST(req)
}
