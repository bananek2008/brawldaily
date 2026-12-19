import { json, withUser } from '@/lib/server/api'
import { MISSIONS } from '@/lib/missions'
import { ACHIEVEMENTS } from '@/lib/achievements'

export const dynamic = 'force-dynamic'

export const GET = withUser(async () => json({ missions: MISSIONS, achievements: ACHIEVEMENTS }))
