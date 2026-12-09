import { json, withUser } from '@/lib/server/api'
import { claimMission } from '@/lib/server/engine'
import { rateLimit } from '@/lib/server/session'

export const POST = withUser(async (user, _req, ctx: { params: Promise<{ id: string }> }) => {
  if (!rateLimit(`claim:${user.id}`, 20, 60_000)) return json({ error: 'rate_limited' }, 429)
  const { id } = await ctx.params
  const res = await claimMission(user.id, id)
  if ('error' in res) {
    const codes: Record<string, number> = { not_found: 404, already_claimed: 409, not_ready: 409, mission_locked: 409, cooldown: 409, daily_cap: 429, server: 500 }
    const status = codes[String(res.error)] ?? 400
    return json(res, status)
  }
  return json(res)
})
