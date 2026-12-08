import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { getUser, isAdminEmail, audit } from '@/lib/server/session'
import { ensureRewardsSchema } from '@/lib/server/rewards'

async function admin(){const user=await getUser();return user&&isAdminEmail(user.email)?user:null}
export async function GET(){
 const user=await admin()
 if(!user)return json({error:'forbidden'},403)
 await ensureRewardsSchema()
 const r=await pool.query('SELECT item_id,emoji,image_data_url,display_name,updated_at FROM reward_item_art ORDER BY item_id')
 return json({items:r.rows})
}
export async function POST(req:Request){
 const user=await admin()
 if(!user)return json({error:'forbidden'},403)
 const input=await body<{itemId?:string;emoji?:string;label?:string;dataUrl?:string|null}>(req)
 const itemId=typeof input.itemId==='string'?input.itemId.trim():''
 const emoji=typeof input.emoji==='string'?input.emoji.trim():'🎁'
 const dataUrl=input.dataUrl??''
 const label=typeof input.label==='string'?input.label.trim():''
 if(label.length>80)return json({error:'invalid_label'},400)
 if(!/^[a-z0-9_-]{1,100}$/.test(itemId)||!emoji||emoji.length>16)return json({error:'invalid_fields'},400)
 if(dataUrl&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(dataUrl)||dataUrl.length>1_300_000))return json({error:'invalid_image'},400)
 await ensureRewardsSchema()
 if(dataUrl){
  await pool.query(`INSERT INTO reward_item_art(item_id,emoji,image_data_url,display_name) VALUES($1,$2,$3,$4)
    ON CONFLICT(item_id) DO UPDATE SET emoji=EXCLUDED.emoji,image_data_url=EXCLUDED.image_data_url,display_name=EXCLUDED.display_name,updated_at=now()`,[itemId,emoji,dataUrl,label||null])
 }else if(input.dataUrl===null){
  await pool.query(`INSERT INTO reward_item_art(item_id,emoji,image_data_url,display_name) VALUES($1,$2,NULL,$3)
    ON CONFLICT(item_id) DO UPDATE SET emoji=EXCLUDED.emoji,image_data_url=NULL,display_name=EXCLUDED.display_name,updated_at=now()`,[itemId,emoji,label||null])
 }else if(input.label!==undefined){
  await pool.query(`INSERT INTO reward_item_art(item_id,emoji,display_name) VALUES($1,$2,$3)
    ON CONFLICT(item_id) DO UPDATE SET emoji=EXCLUDED.emoji,display_name=EXCLUDED.display_name,updated_at=now()`,[itemId,emoji,label||null])
 }else return json({error:'missing_image'},400)
 await audit(user.email,'reward_item_art_update',{itemId,reset:!dataUrl})
 return json({ok:true})
}
