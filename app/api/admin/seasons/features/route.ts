import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'
import { ensureSeasonFeaturesSchema } from '@/lib/server/seasons-features'

async function admin(){const u=await getUser();return u&&isAdminEmail(u.email)?u:null}
const sources=['mission_claims','login_days','daily_bonus','market_purchases','achievement_claims','battle_count','market_visit','inventory_visit']
const categories=['daily','weekly','seasonal','special']
const cosmetics=['badge','avatar_frame','profile_theme','ui_theme','visual_effect','title','decoration','profile_icon','cosmetic_set']
const rarities=['common','rare','epic','legendary','exclusive']
function image(v:unknown){if(v===null||v==='')return null;const s=String(v);return s.length<=3000000&&(/^https:\/\//i.test(s)||/^data:image\/(png|jpeg|webp);base64,/i.test(s))?s:undefined}
export async function GET(){
 const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonFeaturesSchema()
 const [tasks,items,seasons]=await Promise.all([
  pool.query("SELECT * FROM season_tasks ORDER BY starts_at DESC,category,title"),
  pool.query("SELECT * FROM season_cosmetics ORDER BY created_at DESC"),
  pool.query("SELECT id,season_number,name,subtitle,theme,accent,banner_url,starts_at,ends_at,published,premium_price,level_count FROM season_definitions ORDER BY starts_at DESC LIMIT 18")
 ])
 return json({tasks:tasks.rows,cosmetics:items.rows,seasons:seasons.rows,sources,categories,cosmeticCategories:cosmetics,rarities})
}
export async function POST(req:Request){
 const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonFeaturesSchema()
 const b=await req.json().catch(()=>({}))
 if(b.action==='save_task'){
  const id=String(b.id??'').trim()||'task-'+crypto.randomUUID(),seasonId=String(b.seasonId??''),category=String(b.category??''),title=String(b.title??'').trim(),description=String(b.description??'').trim(),source=String(b.sourceType??''),difficulty=String(b.difficulty??'normal'),xp=Number(b.xpReward),target=Number(b.targetCount),img=image(b.imageUrl)
  const start=String(b.startsAt??''),end=String(b.endsAt??'')
  const cap:Record<string,number>={daily:30,weekly:80,seasonal:160,special:100}
  if(!title||title.length>100||description.length>400||!seasonId||!categories.includes(category)||!sources.includes(source)||!['easy','normal','hard','expert'].includes(difficulty)||!Number.isInteger(xp)||xp<1||xp>cap[category]||!Number.isInteger(target)||target<1||target>10000||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(end)||end<=start||img===undefined)return json({error:'invalid_task'},400)
  const s=await pool.query("SELECT id,starts_at,ends_at FROM season_definitions WHERE id=$1",[seasonId]);if(!s.rowCount)return json({error:'season_not_found'},404);const dates=await pool.query("SELECT ($1::timestamp AT TIME ZONE 'Europe/Warsaw') >= $3::timestamptz start_ok,($2::timestamp AT TIME ZONE 'Europe/Warsaw') <= $4::timestamptz end_ok",[start,end,s.rows[0].starts_at,s.rows[0].ends_at]);if(!dates.rows[0].start_ok||!dates.rows[0].end_ok)return json({error:'task_outside_season'},400)
  await pool.query("INSERT INTO season_tasks(id,season_id,category,title,description,image_url,difficulty,xp_reward,source_type,target_count,starts_at,ends_at,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,($11::timestamp AT TIME ZONE 'Europe/Warsaw'),($12::timestamp AT TIME ZONE 'Europe/Warsaw'),$13) ON CONFLICT(id) DO UPDATE SET season_id=EXCLUDED.season_id,category=EXCLUDED.category,title=EXCLUDED.title,description=EXCLUDED.description,image_url=EXCLUDED.image_url,difficulty=EXCLUDED.difficulty,xp_reward=EXCLUDED.xp_reward,source_type=EXCLUDED.source_type,target_count=EXCLUDED.target_count,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,active=EXCLUDED.active",
   [id,seasonId,category,title,description,img,difficulty,xp,source,target,start,end,b.active!==false])
  await audit(u.email,'season_task_save',{id,seasonId,category,source,xp,target});return json({ok:true,id})
 }
 if(b.action==='save_cosmetic'){
  const id=String(b.id??'').trim()||'cosmetic-'+crypto.randomUUID(),seasonId=b.seasonId?String(b.seasonId):null,name=String(b.name??'').trim(),description=String(b.description??'').trim(),category=String(b.category??''),rarity=String(b.rarity??'rare'),img=image(b.imageUrl)
  if(!name||name.length>100||description.length>500||!/^[a-z][a-z0-9_-]{1,39}$/.test(category)||!rarities.includes(rarity)||img===undefined)return json({error:'invalid_cosmetic'},400)
  if(seasonId){const s=await pool.query("SELECT 1 FROM season_definitions WHERE id=$1",[seasonId]);if(!s.rowCount)return json({error:'season_not_found'},404)}
  if(b.id){const old=await pool.query("SELECT category FROM season_cosmetics WHERE id=$1",[id]);if(old.rows[0]&&old.rows[0].category!==category){const usage=await pool.query("SELECT 1 FROM season_entitlements WHERE cosmetic_id=$1 UNION ALL SELECT 1 FROM season_cosmetic_loadouts WHERE cosmetic_id=$1 LIMIT 1",[id]);if(usage.rowCount)return json({error:'category_locked'},409)}}
  await pool.query("INSERT INTO season_cosmetics(id,season_id,name,description,category,rarity,image_url,active,visible,equippable) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(id) DO UPDATE SET season_id=EXCLUDED.season_id,name=EXCLUDED.name,description=EXCLUDED.description,category=EXCLUDED.category,rarity=EXCLUDED.rarity,image_url=EXCLUDED.image_url,active=EXCLUDED.active,visible=EXCLUDED.visible,equippable=EXCLUDED.equippable,updated_at=now()",
   [id,seasonId,name,description,category,rarity,img,b.active!==false,b.visible!==false,b.equippable!==false])
  if(b.active===false||b.equippable===false)await pool.query("DELETE FROM season_cosmetic_loadouts WHERE cosmetic_id=$1",[id])
  await audit(u.email,'season_cosmetic_save',{id,category,rarity,active:b.active!==false,visible:b.visible!==false});return json({ok:true,id})
 }
 return json({error:'invalid_action'},400)
}
