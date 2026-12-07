import { pool } from '@/lib/db'
import { json } from '@/lib/server/api'
import { ensureProfile, getUser, isAdminEmail, isTesterUser, recordActivity } from '@/lib/server/session'

export async function GET() {
  const user = await getUser()
  if (!user) return json({ authenticated: false })
  const profile = await ensureProfile(user)
  await recordActivity(user.id, 'login')
  const [bal, tester] = await Promise.all([
    pool.query('SELECT COALESCE(sum(amount),0)::int AS b FROM bc_ledger WHERE user_id=$1', [user.id]),
    isTesterUser(user.id),
  ])
  return json({
    authenticated: true,
    user: { id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified },
    profile, balance: bal.rows[0].b, isAdmin: isAdminEmail(user.email),
    isTester: tester.tester, mustChangePassword: tester.mustChangePassword,
  })
}
