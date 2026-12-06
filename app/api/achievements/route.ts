import { json, withUser } from '@/lib/server/api'
import { evaluateAchievements } from '@/lib/server/engine'

export const GET = withUser(async (user) => json({ states: await evaluateAchievements(user.id, user) }))
