import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { audit } from '@/lib/server/session'

export const DELETE = withUser(async (user, req) => {
  const b = await body<{ confirm?: string }>(req)
  if (b.confirm !== user.email) return json({ error: 'confirm' }, 400)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`SELECT set_config('app.allow_ledger_purge', 'on', true)`)
    for (const [t, c] of [
      ['bc_ledger', 'user_id'], ['mission_claims', 'user_id'], ['user_achievements', 'user_id'], ['snapshots', 'user_id'],
      ['battles', 'user_id'], ['favorites', 'user_id'], ['activity', 'user_id'], ['reports', 'reporter'],
      ['profiles', 'user_id'], ['linked_accounts', '"userId"'],
    ]) await client.query(`DELETE FROM ${t} WHERE ${c}=$1`, [user.id])
    await client.query('DELETE FROM friendships WHERE requester=$1 OR addressee=$1', [user.id])
    await client.query('DELETE FROM "user" WHERE id=$1', [user.id])
    await client.query('COMMIT')
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
  await audit('system', 'account_deleted', { userId: user.id })
  return json({ ok: true })
})
