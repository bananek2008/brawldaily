import { json, withUser } from '@/lib/server/api'
import { claimAchievement } from '@/lib/server/engine'

export const POST = withUser(async (user, _req, ctx: { params: Promise<{ id: string }> }) => {
  const res = await claimAchievement(user.id, (await ctx.params).id)
  if ('error' in res) return json(res, res.error === 'not_found' ? 404 : res.error === 'daily_cap' ? 429 : 409)
  return json(res)
})
