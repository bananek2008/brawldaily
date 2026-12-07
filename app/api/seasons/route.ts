import { json, withUser } from '@/lib/server/api'
import { getSeasonForUser } from '@/lib/server/seasons'
export const GET=withUser(async user=>json({season:await getSeasonForUser(user.id)}))
