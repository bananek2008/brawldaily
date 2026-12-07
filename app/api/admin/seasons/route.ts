import { pool } from '@/lib/db'
import { json } from '@/lib/server/api'
import { ensureSeasonsSchema } from '@/lib/server/seasons'
import { getUser, isAdminEmail, audit } from '@/lib/server/session'

async function admin(){const u=await getUser();return u&&isAdminEmail(u.email)?u:null}
function validImage(v:unknown){if(v===null||v==='')return null;const s=String(v);return s.length<=3000000&&(/^https:\/\//i.test(s)||/^data:image\/(png|jpeg|webp);base64,/i.test(s))?s:undefined}
export async function GET(){const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonsSchema();const [r,l]=await Promise.all([pool.query('SELECT id,season_number,name,subtitle,theme,accent,banner_url,starts_at,ends_at,published,premium_price FROM season_definitions ORDER BY starts_at DESC LIMIT 18'),pool.query('SELECT season_id,level,xp_required,free_reward,premium_reward FROM season_levels ORDER BY season_id,level')]);return json({seasons:r.rows,levels:l.rows})}
export async function POST(req:Request){
 const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonsSchema()
 const b=await req.json().catch(()=>({}))
 if(b.action==='update_season'){
  const price=Number(b.premium_price);if(!Number.isInteger(price)||price<500||price>10000)return json({error:'invalid_price'},400)
  const banner=validImage(b.banner_url);if(banner===undefined)return json({error:'invalid_image'},400)
  const r=await pool.query('UPDATE season_definitions SET premium_price=$2,name=$3,subtitle=$4,theme=$5,accent=$6,banner_url=$7 WHERE id=$1 RETURNING id',[String(b.id??''),price,String(b.name??'').trim().slice(0,80),String(b.subtitle??'').trim().slice(0,180),String(b.theme??'').replace(/[^a-z0-9-]/g,'').slice(0,40),/^#[0-9a-fA-F]{6}$/.test(String(b.accent))?String(b.accent):'#8b5cf6',banner]);if(!r.rowCount)return json({error:'not_found'},404);await audit(u.email,'season_update',{id:b.id,price});return json({ok:true})
 }
 if(b.action==='update_level'){
  const id=String(b.id??''),level=Number(b.level),xp=Number(b.xp_required),track=b.track==='premium'?'premium':'free',reward=b.reward
  if(!Number.isInteger(level)||level<1||level>35||!Number.isInteger(xp)||xp<0||xp>20000||!reward||typeof reward.name!=='string'||typeof reward.type!=='string')return json({error:'invalid_level'},400)
  const bounds=await pool.query('SELECT (SELECT xp_required FROM season_levels WHERE season_id=$1 AND level=$2) prev,(SELECT xp_required FROM season_levels WHERE season_id=$1 AND level=$3) next',[id,level-1,level+1])
  if((level>1&&xp<Number(bounds.rows[0].prev))||(level<35&&xp>Number(bounds.rows[0].next)))return json({error:'xp_order'},409)
  const column=track==='premium'?'premium_reward':'free_reward'
  await pool.query(`UPDATE season_levels SET ${column}=$3::jsonb,xp_required=$4 WHERE season_id=$1 AND level=$2`,[id,level,JSON.stringify(reward),xp]);await audit(u.email,'season_level_update',{id,level,track});return json({ok:true})
 }
 if(b.action==='publish'){const r=await pool.query('UPDATE season_definitions SET published=$2 WHERE id=$1 RETURNING id',[String(b.id??''),b.published===true]);if(!r.rowCount)return json({error:'not_found'},404);await audit(u.email,'season_publish',{id:b.id,published:b.published===true});return json({ok:true})}
 if(b.action!=='create')return json({error:'invalid'},400)
 const month=String(b.month??'');if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return json({error:'invalid_month'},400)
 const name=String(b.name??'').trim().slice(0,80),subtitle=String(b.subtitle??'').trim().slice(0,180),theme=String(b.theme??'neon-frontier').replace(/[^a-z0-9-]/g,'').slice(0,40),accent=/^#[0-9a-fA-F]{6}$/.test(String(b.accent))?String(b.accent):'#8b5cf6'
 if(!name)return json({error:'name_required'},400)
 const price=Number(b.premium_price??2100);if(!Number.isInteger(price)||price<500||price>10000)return json({error:'invalid_price'},400)
 const banner=validImage(b.banner_url);if(banner===undefined)return json({error:'invalid_image'},400)
 const [yr,mo]=month.split('-').map(Number),num=(yr-2026)*12+mo,id='season-'+month
 const c=await pool.connect();try{
  await c.query('BEGIN')
  const s=await c.query(`INSERT INTO season_definitions(id,season_number,name,subtitle,theme,accent,starts_at,ends_at,published,premium_price,banner_url)
   VALUES($1,$2,$3,$4,$5,$6,(($7||'-01')::timestamp AT TIME ZONE 'Europe/Warsaw'),((($7||'-01')::date+interval '1 month')::timestamp AT TIME ZONE 'Europe/Warsaw'),false,$8,$9)
   ON CONFLICT(id) DO NOTHING RETURNING id`,[id,num,name,subtitle,theme,accent,month,price,banner])
  if(!s.rowCount){await c.query('ROLLBACK');return json({error:'season_exists'},409)}
  let xp=0
  for(let level=1;level<=35;level++){if(level>1)xp+=75+4*(level-2)
   const free=level===35?{type:'badge',name:'Odznaka finałowa · '+name,theme}:level%3===0?{type:'profile_icon',name:'Ikona · '+name+' '+level,theme}:{type:'brawlcoins',name:'Nagroda BC',amount:40+level*5}
   const premium=level===35?{type:'profile_theme',name:'Motyw Premium · '+name,theme,rarity:'legendary'}:level%2===0?{type:'visual_effect',name:'Efekt · '+name+' '+level,theme}:{type:'brawlcoins',name:'Nagroda Premium BC',amount:100+level*8}
   await c.query('INSERT INTO season_levels(season_id,level,xp_required,free_reward,premium_reward) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)',[id,level,xp,JSON.stringify(free),JSON.stringify(premium)])
  }
  await c.query('COMMIT');await audit(u.email,'season_create',{id,month,name});return json({ok:true,id})
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
}
