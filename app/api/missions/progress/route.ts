import { json, withUser } from '@/lib/server/api'
import { computeProgress, evaluateAchievements, syncAccount } from '@/lib/server/engine'

export const GET = withUser(async (user) => {
  const sync = await syncAccount(user.id).catch(() => ({ error: 'unavailable' as const }))
  const data = await computeProgress(user.id)
  await evaluateAchievements(user.id, user)
  return json({ ...data, sync })
})
