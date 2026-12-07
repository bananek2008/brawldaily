import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'
import { ensureSeasonFeaturesSchema } from '@/lib/server/seasons-features'
import { credit } from '@/lib/server/engine'

async function admin(){const u=await getUser();return u&&isAdminEmail(u.email)?u:null}
const sources=['mission_claims','login_days','daily_bonus','market_purchases','achievement_claims','battle_count','market_visit','inventory_visit']
const categories=['daily','weekly','seasonal','special']
const cosmetics=['badge','avatar_frame','profile_theme','ui_theme','visual_effect','title','decoration','profile_icon','cosmetic_set']
const rarities=['common','rare','epic','legendary','exclusive']
function image(v:unknown){if(v===null||v==='')return null;const s=String(v);return s.length<=3000000&&(/^https:\/\//i.test(s)||/^data:image\/(png|jpeg|webp);base64,/i.test(s))?s:undefined}
export async function GET(){
 const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonFeaturesSchema()
 const [tasks,items,seasons,assets]=await Promise.all([
  pool.query("SELECT * FROM season_tasks ORDER BY starts_at DESC,category,title"),
  pool.query("SELECT * FROM season_cosmetics ORDER BY created_at DESC"),
  pool.query("SELECT id,season_number,name,subtitle,theme,accent,banner_url,starts_at,ends_at,published,premium_price,level_count FROM season_definitions ORDER BY starts_at DESC LIMIT 18"),
  pool.query("SELECT id,name,data_url,created_at FROM season_assets ORDER BY created_at DESC LIMIT 100")
 ])
 return json({tasks:tasks.rows,cosmetics:items.rows,seasons:seasons.rows,assets:assets.rows,sources,categories,cosmeticCategories:cosmetics,rarities})
}
export async function POST(req:Request){
 const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonFeaturesSchema()
 const b=await req.json().catch(()=>({}))
 if(b.action==='save_asset'){
  const name=String(b.name??'').trim().slice(0,100),data=image(b.imageUrl)
  if(!name||!data||!String(data).startsWith('data:image/webp;base64,')||String(data).length>3000000)return json({error:'invalid_asset'},400)
  const id='season-asset-'+crypto.randomUUID()
  await pool.query('INSERT INTO season_assets(id,name,data_url,created_by) VALUES($1,$2,$3,$4)',[id,name,data,u.email])
  await audit(u.email,'season_asset_upload',{id,name});return json({ok:true,id})
 }
 if(b.action==='delete_asset'){
  const id=String(b.id??'');const r=await pool.query('DELETE FROM season_assets WHERE id=$1 RETURNING id',[id]);if(!r.rowCount)return json({error:'asset_not_found'},404);await audit(u.email,'season_asset_delete',{id});return json({ok:true})
 }
 if(b.action==='grant_user'){
  const username=String(b.username??'').trim().toLowerCase(),kind=String(b.kind??''),amount=Number(b.amount),profile=await pool.query('SELECT user_id FROM profiles WHERE username=$1',[username])
  if(!profile.rows[0])return json({error:'user_not_found'},404)
  const userId=String(profile.rows[0].user_id)
  if(kind==='brawlcoins'){
   if(!Number.isInteger(amount)||amount<1||amount>100000)return json({error:'invalid_amount'},400)
   const result=await credit({userId,amount,reason:'Nagroda sezonowa od administratora',sourceType:'admin',sourceId:u.email,idempotencyKey:'season-admin-bc:'+crypto.randomUUID(),actor:u.email})
   await audit(u.email,'season_manual_brawlcoins',{username,amount});return json({ok:true,balance:result.balance})
  }
  if(kind==='season_xp'){
   if(!Number.isInteger(amount)||amount<1||amount>100000)return json({error:'invalid_amount'},400)
   const seasonId=String(b.seasonId??''),c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['season-xp:'+userId]);const season=await c.query('SELECT id FROM season_definitions WHERE id=$1 AND published=true AND starts_at<=now() AND ends_at>now() FOR UPDATE',[seasonId]);if(!season.rowCount){await c.query('ROLLBACK');return json({error:'no_active_season'},404)}const event=await c.query("INSERT INTO season_xp_events(user_id,season_id,source_key,xp,source_type) VALUES($1,$2,$3,$4,'admin') ON CONFLICT DO NOTHING RETURNING xp",[userId,seasonId,'admin-grant:'+crypto.randomUUID(),amount]);if(event.rowCount)await c.query('INSERT INTO season_progress(user_id,season_id,xp_total) VALUES($1,$2,$3) ON CONFLICT(user_id,season_id) DO UPDATE SET xp_total=season_progress.xp_total+EXCLUDED.xp_total,updated_at=now()',[userId,seasonId,amount]);await c.query('COMMIT');await audit(u.email,'season_manual_xp',{username,amount,seasonId});return json({ok:true,xp:event.rows[0]?.xp??0})}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  }
  if(kind==='cosmetic'){
   const cosmeticId=String(b.cosmeticId??''),seasonId=String(b.seasonId??'');const item=await pool.query('SELECT id,season_id,name,category FROM season_cosmetics WHERE id=$1',[cosmeticId]);if(!item.rows[0])return json({error:'cosmetic_not_found'},404)
   const sid=seasonId||item.rows[0].season_id;if(!sid)return json({error:'season_required'},400)
   const level=-Date.now()-Math.floor(Math.random()*1000000)
   await pool.query('INSERT INTO season_entitlements(user_id,season_id,level,track,reward_type,reward_name,metadata,cosmetic_id) VALUES($1,$2,$3,\'admin\',$4,$5,$6,$7)',[userId,sid,level,item.rows[0].category,item.rows[0].name,JSON.stringify({adminGrant:true}),cosmeticId])
   await audit(u.email,'season_manual_cosmetic',{username,cosmeticId,seasonId:sid});return json({ok:true})
  }
  return json({error:'invalid_grant_type'},400)
 }
 if(b.action==='delete_task'){
  const id=String(b.id??'');if(!id)return json({error:'invalid_task'},400)
  const r=await pool.query('UPDATE season_tasks SET active=false WHERE id=$1 RETURNING id',[id]);if(!r.rowCount)return json({error:'task_not_found'},404)
  await audit(u.email,'season_task_deactivate',{id});return json({ok:true})
 }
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
