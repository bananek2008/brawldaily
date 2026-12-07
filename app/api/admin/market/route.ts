import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'
import { ensureMarketSchema } from '@/lib/server/market'

const CATEGORIES = ['pin','spray','profile_icon','title','profile_theme'] as const
const RARITIES = ['common','rare','epic','mythic','legendary','limited'] as const
const OFFERS = ['standard','new','featured','limited','seasonal','rotating'] as const
async function admin() { const u=await getUser(); return u&&isAdminEmail(u.email)?u:null }

export async function GET() {
  const u=await admin()
  if(!u)return json({error:'forbidden'},403)
  await ensureMarketSchema()
  const r=await pool.query(`SELECT id,name,description,category,rarity,price,image_url,emoji,bonus_config,offer_type,starts_at,ends_at,featured,active,sort_order
    FROM market_items WHERE category=ANY($1::text[]) ORDER BY category,sort_order,name`,[CATEGORIES])
  return json({items:r.rows,categories:CATEGORIES,rarities:RARITIES,offers:OFFERS})
}

export async function POST(req:Request) {
  const u=await admin()
  if(!u)return json({error:'forbidden'},403)
  await ensureMarketSchema()
  const b=await body<Record<string,unknown>>(req)
  if(b.action!=='save'&&b.action!=='archive')return json({error:'invalid_action'},400)
  const id=typeof b.id==='string'?b.id.trim():''
  if(b.action==='archive'){
    if(!id||id.length>100)return json({error:'invalid_id'},400)
    await pool.query(`UPDATE market_items SET active=false,updated_at=now() WHERE id=$1 AND category=ANY($2::text[])`,[id,CATEGORIES])
    await audit(u.email,'market_item_archive',{id})
    return json({ok:true})
  }
  const name=String(b.name??'').trim(),description=String(b.description??'').trim()
  const category=String(b.category??''),rarity=String(b.rarity??''),offerType=String(b.offerType??'standard')
  const price=Number(b.price),emoji=String(b.emoji??'✨').slice(0,16)
  const imageUrl=b.imageUrl===null||b.imageUrl===''?null:String(b.imageUrl)
  const bonus=(b.bonusConfig&&typeof b.bonusConfig==='object'&&!Array.isArray(b.bonusConfig)?b.bonusConfig:{}) as Record<string,unknown>
  if(!name||name.length>80||description.length>400||!CATEGORIES.includes(category as any)||!RARITIES.includes(rarity as any)||!OFFERS.includes(offerType as any)||!Number.isInteger(price)||price<1||price>100000)return json({error:'invalid_fields'},400)
  if(imageUrl&&(imageUrl.length>1_500_000||(!/^https:\/\//i.test(imageUrl)&&!/^data:image\/(png|jpeg|webp);base64,/i.test(imageUrl))))return json({error:'invalid_image'},400)
  const startsAt=b.startsAt?new Date(String(b.startsAt)):null,endsAt=b.endsAt?new Date(String(b.endsAt)):null
  if((startsAt&&!Number.isFinite(startsAt.getTime()))||(endsAt&&!Number.isFinite(endsAt.getTime()))||(startsAt&&endsAt&&endsAt<=startsAt))return json({error:'invalid_dates'},400)
  const bonusConfig:Record<string,number>={}
  for(const key of ['daily','weekly','monthly','event']){
    const value=Number(bonus[key]??0)
    if(!Number.isInteger(value)||value<0||value>10)return json({error:'invalid_bonus'},400)
    if(value)bonusConfig[key]=value
  }
  const itemId=id||('custom-'+crypto.randomUUID())
  if(itemId.length>100)return json({error:'invalid_id'},400)
  if(id){
    const existing=await pool.query('SELECT category FROM market_items WHERE id=$1',[id])
    if(existing.rows[0]&&existing.rows[0].category!==category){
      const owned=await pool.query('SELECT 1 FROM market_purchases WHERE item_id=$1 LIMIT 1',[id])
      if(owned.rowCount)return json({error:'category_locked'},409)
    }
  }
  await pool.query(`INSERT INTO market_items(id,name,description,category,rarity,price,image_url,emoji,bonus_config,offer_type,featured,active,starts_at,ends_at,updated_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,true,$12,$13,now())
    ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,category=EXCLUDED.category,rarity=EXCLUDED.rarity,
      price=EXCLUDED.price,image_url=EXCLUDED.image_url,emoji=EXCLUDED.emoji,bonus_config=EXCLUDED.bonus_config,offer_type=EXCLUDED.offer_type,
      featured=EXCLUDED.featured,active=true,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,updated_at=now()`,
    [itemId,name,description,category,rarity,price,imageUrl,emoji,JSON.stringify(bonusConfig),offerType,b.featured===true,startsAt,endsAt])
  await audit(u.email,'market_item_save',{id:itemId,category,rarity,price,offerType})
  return json({ok:true,id:itemId})
}
