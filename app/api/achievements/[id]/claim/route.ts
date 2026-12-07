import { json, withUser } from '@/lib/server/api'
import { claimAchievement } from '@/lib/server/engine'
import { rateLimit } from '@/lib/server/session'

export const POST = withUser(async (user, _req, ctx: { params: Promise<{ id: string }> }) => {
  if (!rateLimit(`achievement-claim:${user.id}`, 20, 60_000)) return json({error:'rate_limited'},429)
  const res = await claimAchievement(user.id, (await ctx.params).id)
  if ('error' in res) return json(res, res.error === 'not_found' ? 404 : res.error === 'daily_cap' ? 429 : res.error === 'server' ? 500 : 409)
  return json(res)
})
