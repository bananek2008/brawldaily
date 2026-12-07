import { pool } from '@/lib/db'
import { json } from '@/lib/server/api'
import { getUser, isTesterUser } from '@/lib/server/session'

export async function POST(req: Request) {
  const user = await getUser()
  if (!user) return json({ error: 'auth' }, 401)
  const tester = await isTesterUser(user.id)
  if (!tester.tester) return json({ error: 'not_tester' }, 403)
  const input = await req.json().catch(() => ({})) as { changed?: boolean }
  if (input.changed !== true) return json({ error: 'invalid' }, 400)
  await pool.query('UPDATE tester_accounts SET must_change_password=false WHERE user_id=$1', [user.id])
  return json({ ok: true })
}
