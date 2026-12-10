import { json } from '@/lib/server/api'
import { getUser, isAdminEmail, isTesterUser, rateLimit } from '@/lib/server/session'

export async function POST(request: Request) {
  const user = await getUser()
  if (!user) return json({ error: 'unauthorized' }, 401)
  const tester = await isTesterUser(user.id)
  if (!tester.tester || isAdminEmail(user.email)) return json({ error: 'forbidden' }, 403)
  if (!rateLimit('admin-session-check:' + user.id, 12, 60_000)) return json({ error: 'rate_limited' }, 429)
  const payload = await request.json().catch(() => ({})) as { emails?: unknown }
  const emails = Array.isArray(payload.emails) ? payload.emails.filter((value): value is string => typeof value === 'string').slice(0, 4) : []
  const adminEmails = [...new Set(emails.map(email => email.trim().toLowerCase()).filter(email => email && isAdminEmail(email)))]
  return json({ adminEmails })
}
