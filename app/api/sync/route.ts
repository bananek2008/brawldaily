import { json, withUser } from '@/lib/server/api'
import { syncAccount } from '@/lib/server/engine'
import { rateLimit } from '@/lib/server/session'

export const POST = withUser(async (user) => {
  if (!rateLimit(`sync:${user.id}`, 3, 60_000)) return json({ error: 'rate_limited' }, 429)
  const res = await syncAccount(user.id, true)
  if ('error' in res) return json(res, res.error === 'not_linked' ? 404 : res.error === 'rate_limited' ? 429 : 503)
  return json(res)
})
