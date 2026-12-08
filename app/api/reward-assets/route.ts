import { pool } from '@/lib/db'
import { json } from '@/lib/server/api'
import { ensureRewardsSchema } from '@/lib/server/rewards'
export const dynamic='force-dynamic'
export async function GET(){
 await ensureRewardsSchema()
 const r=await pool.query('SELECT item_id,emoji,image_data_url,display_name FROM reward_item_art')
 return json({items:r.rows})
}
