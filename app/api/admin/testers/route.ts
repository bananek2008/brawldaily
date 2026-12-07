import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { auth } from '@/lib/auth'
import { audit, ensureTesterSchema, getUser, isAdminEmail } from '@/lib/server/session'

async function admin() {
  const user = await getUser()
  return user && isAdminEmail(user.email) ? user : null
}

export async function GET() {
  const user = await admin()
  if (!user) return json({ error: 'forbidden' }, 403)
  await ensureTesterSchema()
  const result = await pool.query(`
    SELECT t.user_id, t.email, t.created_at, t.must_change_password, u.name
    FROM tester_accounts t JOIN "user" u ON u.id=t.user_id
    ORDER BY t.created_at DESC
  `)
  return json({ testers: result.rows })
}

export async function POST(req: Request) {
  const actor = await admin()
  if (!actor) return json({ error: 'forbidden' }, 403)
  await ensureTesterSchema()
  const input = await body<{ email?: string; name?: string }>(req)
  const email = String(input.email ?? '').trim().toLowerCase()
  const name = String(input.name ?? '').trim().slice(0, 60)
  if (!/^[^\s@]+@gmail\.com$/i.test(email) || !name) return json({ error: 'invalid' }, 400)
  if (isAdminEmail(email)) return json({ error: 'admin_cannot_be_tester' }, 409)

  const existing = await pool.query('SELECT id FROM "user" WHERE lower(email)=lower($1)', [email])
  let userId: string
  let temporaryPassword: string | null = null
  let mustChangePassword = false

  if (existing.rows[0]) {
    userId = existing.rows[0].id
  } else {
    temporaryPassword = `BD-${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}aA7!`
    const created = await auth.api.signUpEmail({ body: { email, password: temporaryPassword, name } })
    if (!created?.user?.id) return json({ error: 'account_creation_failed' }, 400)
    userId = created.user.id
    mustChangePassword = true
  }

  await pool.query(`INSERT INTO tester_accounts(user_id,email,must_change_password) VALUES($1,$2,$3)
    ON CONFLICT(user_id) DO UPDATE SET email=EXCLUDED.email`, [userId, email, mustChangePassword])
  await audit(actor.email, 'tester_assigned', { email, createdAccount: Boolean(temporaryPassword) })
  return json({ ok: true, email, createdAccount: Boolean(temporaryPassword), temporaryPassword })
}

export async function DELETE(req: Request) {
  const actor = await admin()
  if (!actor) return json({ error: 'forbidden' }, 403)
  await ensureTesterSchema()
  const input = await body<{ userId?: string }>(req)
  if (!input.userId || input.userId === actor.id) return json({ error: 'invalid' }, 400)
  const removed = await pool.query('DELETE FROM tester_accounts WHERE user_id=$1 RETURNING email', [input.userId])
  if (!removed.rowCount) return json({ error: 'not_found' }, 404)
  await audit(actor.email, 'tester_removed', { email: removed.rows[0].email })
  return json({ ok: true })
}
