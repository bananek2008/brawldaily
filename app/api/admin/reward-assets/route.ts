import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { getUser, isAdminEmail, audit } from '@/lib/server/session'
import { ensureRewardsSchema } from '@/lib/server/rewards'

async function admin(){const user=await getUser();return user&&isAdminEmail(user.email)?user:null}
export async function GET(){
 const user=await admin()
 if(!user)return json({error:'forbidden'},403)
 await ensureRewardsSchema()
 const r=await pool.query('SELECT item_id,emoji,image_data_url,updated_at FROM reward_item_art ORDER BY item_id')
 return json({items:r.rows})
}
export async function POST(req:Request){
 const user=await admin()
 if(!user)return json({error:'forbidden'},403)
 const input=await body<{itemId?:string;emoji?:string;dataUrl?:string|null}>(req)
 const itemId=typeof input.itemId==='string'?input.itemId.trim():''
 const emoji=typeof input.emoji==='string'?input.emoji.trim():'🎁'
 const dataUrl=input.dataUrl??''
 if(!/^[a-z0-9_-]{1,100}$/.test(itemId)||!emoji||emoji.length>16)return json({error:'invalid_fields'},400)
 if(dataUrl&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(dataUrl)||dataUrl.length>1_300_000))return json({error:'invalid_image'},400)
 await ensureRewardsSchema()
 if(dataUrl){
  await pool.query(`INSERT INTO reward_item_art(item_id,emoji,image_data_url) VALUES($1,$2,$3)
    ON CONFLICT(item_id) DO UPDATE SET emoji=EXCLUDED.emoji,image_data_url=EXCLUDED.image_data_url,updated_at=now()`,[itemId,emoji,dataUrl])
 }else if(input.dataUrl===null){
  await pool.query(`INSERT INTO reward_item_art(item_id,emoji,image_data_url) VALUES($1,$2,NULL)
    ON CONFLICT(item_id) DO UPDATE SET emoji=EXCLUDED.emoji,image_data_url=NULL,updated_at=now()`,[itemId,emoji])
 }else return json({error:'missing_image'},400)
 await audit(user.email,'reward_item_art_update',{itemId,reset:!dataUrl})
 return json({ok:true})
}
