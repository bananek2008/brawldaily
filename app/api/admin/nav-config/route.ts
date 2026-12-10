import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'
import { ensureNavSchema, NAV_ICONS, NAV_ITEMS } from '@/lib/server/nav-config'

export async function POST(req:Request){
  const user=await getUser()
  if(!user||!isAdminEmail(user.email)) return json({error:'forbidden'},403)
  const input=await body<{href?:string;pl?:string;en?:string;icon?:string;visible?:boolean;dataUrl?:string|null}>(req)
  const item=NAV_ITEMS.find(x=>x.href===input.href)
  const pl=String(input.pl??'').trim(), en=String(input.en??'').trim(), icon=String(input.icon??'')
  const hasImage=Object.prototype.hasOwnProperty.call(input,'dataUrl')
  const dataUrl=input.dataUrl??null
  if(!item||pl.length<1||pl.length>40||en.length<1||en.length>40||!NAV_ICONS.includes(icon)) return json({error:'invalid'},400)
  if(dataUrl!==null&&(typeof dataUrl!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(dataUrl)||dataUrl.length>1_300_000)) return json({error:'invalid_image'},400)
  await ensureNavSchema()
  if(hasImage){
    await pool.query(`INSERT INTO nav_item_config(href,label_pl,label_en,icon,image_data_url,visible) VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(href) DO UPDATE SET label_pl=EXCLUDED.label_pl,label_en=EXCLUDED.label_en,icon=EXCLUDED.icon,image_data_url=EXCLUDED.image_data_url,visible=EXCLUDED.visible,updated_at=now()`,
      [item.href,pl,en,icon,dataUrl,input.visible!==false])
  }else{
    await pool.query(`INSERT INTO nav_item_config(href,label_pl,label_en,icon,visible) VALUES($1,$2,$3,$4,$5)
      ON CONFLICT(href) DO UPDATE SET label_pl=EXCLUDED.label_pl,label_en=EXCLUDED.label_en,icon=EXCLUDED.icon,visible=EXCLUDED.visible,updated_at=now()`,
      [item.href,pl,en,icon,input.visible!==false])
  }
  await audit(user.email,'nav_item_update',{href:item.href,pl,en,icon,hasImage,visible:input.visible!==false})
  return json({ok:true})
}
