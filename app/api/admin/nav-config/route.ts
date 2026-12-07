import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'
import { ensureNavSchema, NAV_ICONS, NAV_ITEMS } from '@/lib/server/nav-config'

export async function POST(req:Request){
  const user=await getUser()
  if(!user||!isAdminEmail(user.email)) return json({error:'forbidden'},403)
  const input=await body<{href?:string;pl?:string;en?:string;icon?:string}>(req)
  const item=NAV_ITEMS.find(x=>x.href===input.href)
  const pl=String(input.pl??'').trim(), en=String(input.en??'').trim(), icon=String(input.icon??'')
  if(!item||pl.length<1||pl.length>40||en.length<1||en.length>40||!NAV_ICONS.includes(icon)) return json({error:'invalid'},400)
  await ensureNavSchema()
  await pool.query(`INSERT INTO nav_item_config(href,label_pl,label_en,icon) VALUES($1,$2,$3,$4)
    ON CONFLICT(href) DO UPDATE SET label_pl=EXCLUDED.label_pl,label_en=EXCLUDED.label_en,icon=EXCLUDED.icon,updated_at=now()`,[item.href,pl,en,icon])
  await audit(user.email,'nav_item_update',{href:item.href,pl,en,icon})
  return json({ok:true})
}
