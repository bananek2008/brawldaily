import { json } from '@/lib/server/api'
import { getNavConfig } from '@/lib/server/nav-config'
export const dynamic='force-dynamic'
export async function GET(){ return json({items:await getNavConfig()}) }
