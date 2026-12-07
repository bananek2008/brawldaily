import { pool } from '@/lib/db'
import { json } from '@/lib/server/api'
import { ensureSeasonsSchema } from '@/lib/server/seasons'
import { getUser, isAdminEmail, audit } from '@/lib/server/session'

async function admin(){const u=await getUser();return u&&isAdminEmail(u.email)?u:null}
function validImage(v:unknown){if(v===null||v==='')return null;const s=String(v);return s.length<=3000000&&(/^https:\/\//i.test(s)||/^data:image\/(png|jpeg|webp);base64,/i.test(s))?s:undefined}
function defaults(level:number,name:string,theme:string,finalLevel=35){const free=level%3===0?{type:'profile_icon',name:'Ikona · '+name+' '+level,theme}:{type:'brawlcoins',name:'Nagroda BC',amount:40+level*5};const premium=level%2===0?{type:'visual_effect',name:'Efekt · '+name+' '+level,theme}:{type:'brawlcoins',name:'Nagroda Premium BC',amount:100+level*8};return {free:level%3===0?free:level===finalLevel?{type:'badge',name:'Odznaka finałowa · '+name,theme}:free,premium:level===finalLevel?{type:'profile_theme',name:'Motyw Premium · '+name,theme,rarity:'legendary'}:premium}}
function threshold(level:number){return level<=1?0:Math.round((level-1)*75+((level-2)*(level-1)/2)*4)}
export async function GET(){
 const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonsSchema()
 const [r,l,stats]=await Promise.all([
  pool.query('SELECT id,season_number,name,subtitle,theme,accent,banner_url,starts_at,ends_at,published,paused,premium_price,level_count FROM season_definitions ORDER BY starts_at DESC LIMIT 30'),
  pool.query('SELECT season_id,level,xp_required,free_reward,premium_reward FROM season_levels ORDER BY season_id,level'),
  pool.query(`SELECT d.id,d.name,d.premium_price,d.level_count,
   (SELECT count(*)::int FROM season_progress p WHERE p.season_id=d.id) participants,
   (SELECT count(*)::int FROM season_premium_purchases p WHERE p.season_id=d.id) premium_holders,
   (SELECT COALESCE(round(avg((SELECT count(*) FROM season_levels l WHERE l.season_id=d.id AND l.xp_required<=p.xp_total)),1),0) FROM season_progress p WHERE p.season_id=d.id) average_level,
   (SELECT count(*)::int FROM season_reward_claims c WHERE c.season_id=d.id) claimed_rewards,
   (SELECT COALESCE(sum(xp_total),0)::bigint FROM season_progress p WHERE p.season_id=d.id) total_xp,
   (SELECT count(*)::int FROM season_levels l WHERE l.season_id=d.id AND l.free_reward IS NOT NULL) free_rewards,
   (SELECT count(*)::int FROM season_levels l WHERE l.season_id=d.id AND l.premium_reward IS NOT NULL) premium_rewards,
   (SELECT COALESCE(sum(CASE WHEN free_reward->>'type'='brawlcoins' THEN (free_reward->>'amount')::int ELSE 0 END),0)::int FROM season_levels l WHERE l.season_id=d.id) free_bc,
   (SELECT COALESCE(sum(CASE WHEN premium_reward->>'type'='brawlcoins' THEN (premium_reward->>'amount')::int ELSE 0 END),0)::int FROM season_levels l WHERE l.season_id=d.id) premium_bc,
   (SELECT COALESCE(max(xp_required),0)::int FROM season_levels l WHERE l.season_id=d.id) completion_xp
   FROM season_definitions d ORDER BY d.starts_at DESC LIMIT 1`)
 ])
 const x=stats.rows[0]??null
 const economy=x?{premium_price:Number(x.premium_price),free_reward_count:Number(x.free_rewards),premium_reward_count:Number(x.premium_rewards),free_brawlcoins:Number(x.free_bc),premium_brawlcoins:Number(x.premium_bc),premium_return_percent:Math.round(Number(x.premium_bc)/Math.max(1,Number(x.premium_price))*100),completion_xp:Number(x.completion_xp),warnings:[...(Number(x.premium_bc)>Number(x.premium_price)?['Wartość BC w ścieżce Premium przekracza cenę karnetu.']:[]),...(Number(x.completion_xp)<1000?['Wymagania XP mogą być zbyt niskie.']:[]),...(Number(x.free_rewards)<Number(x.level_count)||Number(x.premium_rewards)<Number(x.level_count)?['Brakuje nagrody na co najmniej jednym poziomie.']:[])]}:null
 return json({seasons:r.rows,levels:l.rows,stats:x,economy})
}
export async function POST(req:Request){
 const u=await admin();if(!u)return json({error:'forbidden'},403);await ensureSeasonsSchema()
 const b=await req.json().catch(()=>({}))
 if(b.action==='update_season'){
  const id=String(b.id??''),price=Number(b.premium_price),count=Number(b.level_count??35),startAt=new Date(b.starts_at),endAt=new Date(b.ends_at)
  if(!Number.isInteger(price)||price<500||price>10000)return json({error:'invalid_price'},400)
  if(!Number.isInteger(count)||count<1||count>200)return json({error:'invalid_level_count'},400)
  if(!Number.isFinite(startAt.getTime())||!Number.isFinite(endAt.getTime())||endAt<=startAt)return json({error:'invalid_season_dates'},400)
  const banner=validImage(b.banner_url);if(banner===undefined)return json({error:'invalid_image'},400)
  const c=await pool.connect();try{await c.query('BEGIN');const existing=await c.query('SELECT name,theme,level_count FROM season_definitions WHERE id=$1 FOR UPDATE',[id]);if(!existing.rowCount){await c.query('ROLLBACK');return json({error:'not_found'},404)}
   const oldCount=Number(existing.rows[0].level_count)
   if(count<oldCount){const claims=await c.query('SELECT 1 FROM season_reward_claims WHERE season_id=$1 AND level>$2 LIMIT 1',[id,count]);if(claims.rowCount){await c.query('ROLLBACK');return json({error:'levels_already_claimed'},409)}await c.query('DELETE FROM season_levels WHERE season_id=$1 AND level>$2',[id,count])}
   if(count>oldCount){for(let level=oldCount+1;level<=count;level++){const rewards=defaults(level,String(b.name??existing.rows[0].name),String(b.theme??existing.rows[0].theme),count);await c.query('INSERT INTO season_levels(season_id,level,xp_required,free_reward,premium_reward) VALUES($1,$2,$3,$4::jsonb,$5::jsonb) ON CONFLICT DO NOTHING',[id,level,threshold(level),JSON.stringify(rewards.free),JSON.stringify(rewards.premium)])}}
   await c.query('UPDATE season_definitions SET premium_price=$2,name=$3,subtitle=$4,theme=$5,accent=$6,banner_url=$7,level_count=$8,starts_at=$9,ends_at=$10 WHERE id=$1',[id,price,String(b.name??'').trim().slice(0,80),String(b.subtitle??'').trim().slice(0,180),String(b.theme??'').replace(/[^a-z0-9-]/g,'').slice(0,40),/^#[0-9a-fA-F]{6}$/.test(String(b.accent))?String(b.accent):'#8b5cf6',banner,count,startAt.toISOString(),endAt.toISOString()])
   await c.query('COMMIT');await audit(u.email,'season_update',{id,price,level_count:count});return json({ok:true})
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 }
 if(b.action==='swap_level_rewards'){
  const id=String(b.id??''),level=Number(b.level),direction=b.direction==='up'?-1:1,target=level+direction;
  if(!Number.isInteger(level)||level<1)return json({error:'invalid_level'},400);
  const c=await pool.connect();try{await c.query('BEGIN');
   const season=await c.query('SELECT level_count FROM season_definitions WHERE id=$1 FOR UPDATE',[id]),max=Number(season.rows[0]?.level_count??0);
   if(!max||target<1||target>max){await c.query('ROLLBACK');return json({error:'level_boundary'},409)}
   const claims=await c.query('SELECT 1 FROM season_reward_claims WHERE season_id=$1 AND level=ANY($2::int[]) LIMIT 1',[id,[level,target]]);
   if(claims.rowCount){await c.query('ROLLBACK');return json({error:'level_already_claimed'},409)}
   const rows=await c.query('SELECT level,free_reward,premium_reward FROM season_levels WHERE season_id=$1 AND level=ANY($2::int[]) ORDER BY level FOR UPDATE',[id,[level,target]]);
   if(rows.rowCount!==2){await c.query('ROLLBACK');return json({error:'level_not_found'},404)}
   const first=rows.rows.find((x:any)=>Number(x.level)===level),second=rows.rows.find((x:any)=>Number(x.level)===target);
   await c.query('UPDATE season_levels SET free_reward=$3::jsonb,premium_reward=$4::jsonb WHERE season_id=$1 AND level=$2',[id,level,JSON.stringify(second.free_reward),JSON.stringify(second.premium_reward)]);
   await c.query('UPDATE season_levels SET free_reward=$3::jsonb,premium_reward=$4::jsonb WHERE season_id=$1 AND level=$2',[id,target,JSON.stringify(first.free_reward),JSON.stringify(first.premium_reward)]);
   await c.query('COMMIT');await audit(u.email,'season_level_rewards_reorder',{id,from:level,to:target});return json({ok:true});
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 }
 if(b.action==='update_level'){
  const id=String(b.id??''),level=Number(b.level),xp=Number(b.xp_required),track=b.track==='premium'?'premium':'free',reward=b.reward
  const season=await pool.query('SELECT level_count FROM season_definitions WHERE id=$1',[id]),max=Number(season.rows[0]?.level_count??0)
  if(!Number.isInteger(level)||level<1||level>max||!Number.isInteger(xp)||xp<0||xp>200000||!reward||typeof reward.name!=='string'||typeof reward.type!=='string')return json({error:'invalid_level'},400)
  const bounds=await pool.query('SELECT (SELECT xp_required FROM season_levels WHERE season_id=$1 AND level=$2) prev,(SELECT xp_required FROM season_levels WHERE season_id=$1 AND level=$3) next',[id,level-1,level+1])
  if((level>1&&xp<Number(bounds.rows[0].prev))||(level<max&&bounds.rows[0].next!==null&&xp>Number(bounds.rows[0].next)))return json({error:'xp_order'},409)
  const column=track==='premium'?'premium_reward':'free_reward'
  const r=await pool.query(`UPDATE season_levels SET ${column}=$3::jsonb,xp_required=$4 WHERE season_id=$1 AND level=$2`,[id,level,JSON.stringify(reward),xp]);if(!r.rowCount)return json({error:'level_not_found'},404)
  await audit(u.email,'season_level_update',{id,level,track});return json({ok:true})
 }
 if(b.action==='pause'){const id=String(b.id??''),paused=b.paused===true;const r=await pool.query('UPDATE season_definitions SET paused=$2 WHERE id=$1 RETURNING id',[id,paused]);if(!r.rowCount)return json({error:'not_found'},404);await audit(u.email,'season_pause',{id,paused});return json({ok:true})}
 if(b.action==='publish'){
  const id=String(b.id??''),publishing=b.published===true
  if(publishing){const check=await pool.query(`SELECT d.level_count,d.starts_at,d.ends_at,count(l.level)::int levels,count(*) FILTER(WHERE l.free_reward IS NULL OR l.premium_reward IS NULL)::int missing FROM season_definitions d LEFT JOIN season_levels l ON l.season_id=d.id WHERE d.id=$1 GROUP BY d.id`,[id]);const x=check.rows[0];if(!x)return json({error:'not_found'},404);if(Number(x.levels)!==Number(x.level_count)||Number(x.missing)>0||new Date(x.ends_at)<=new Date(x.starts_at))return json({error:'season_incomplete'},409)}
  const r=await pool.query('UPDATE season_definitions SET published=$2 WHERE id=$1 RETURNING id',[id,publishing]);if(!r.rowCount)return json({error:'not_found'},404);await audit(u.email,'season_publish',{id,published:publishing});return json({ok:true})
 }
 if(b.action==='duplicate'){
  const sourceId=String(b.id??''),month=String(b.month??'')
  if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return json({error:'invalid_month'},400)
  const id='season-'+month,[yr,mo]=month.split('-').map(Number),numInput=Number(b.season_number??0)
  const c=await pool.connect();try{await c.query('BEGIN');const source=await c.query('SELECT * FROM season_definitions WHERE id=$1',[sourceId]);if(!source.rowCount){await c.query('ROLLBACK');return json({error:'source_not_found'},404)}
   const src=source.rows[0],num=numInput||Number((await c.query('SELECT COALESCE(max(season_number),0)+1 n FROM season_definitions')).rows[0].n)
   const created=await c.query(`INSERT INTO season_definitions(id,season_number,name,subtitle,theme,accent,starts_at,ends_at,published,premium_price,banner_url,level_count) VALUES($1,$2,$3,$4,$5,$6,$7::timestamptz,$8::timestamptz,false,$9,$10,$11) ON CONFLICT DO NOTHING RETURNING id`,[id,num,String(src.name)+' · kopia',src.subtitle,src.theme,src.accent,month,src.premium_price,src.banner_url,src.level_count])
   if(!created.rowCount){await c.query('ROLLBACK');return json({error:'season_exists'},409)}
   const cosmetics=await c.query('SELECT * FROM season_cosmetics WHERE season_id=$1',[sourceId]),map=new Map<string,string>()
   for(let i=0;i<cosmetics.rows.length;i++){const x=cosmetics.rows[i],newCosmeticId=id+'-cos-'+(i+1);map.set(x.id,newCosmeticId);await c.query('INSERT INTO season_cosmetics(id,season_id,name,description,category,rarity,image_url,active,visible,equippable) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[newCosmeticId,id,x.name,x.description,x.category,x.rarity,x.image_url,x.active,x.visible,x.equippable])}
   const levels=await c.query('SELECT * FROM season_levels WHERE season_id=$1 ORDER BY level',[sourceId])
   for(const l of levels.rows){const free={...l.free_reward},premium={...l.premium_reward};if(free.cosmetic_id&&map.has(free.cosmetic_id))free.cosmetic_id=map.get(free.cosmetic_id);if(premium.cosmetic_id&&map.has(premium.cosmetic_id))premium.cosmetic_id=map.get(premium.cosmetic_id);await c.query('INSERT INTO season_levels(season_id,level,xp_required,free_reward,premium_reward) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)',[id,l.level,l.xp_required,JSON.stringify(free),JSON.stringify(premium)])}
   const tasks=await c.query('SELECT * FROM season_tasks WHERE season_id=$1 ORDER BY created_at,id',[sourceId])
   for(let i=0;i<tasks.rows.length;i++){const t=tasks.rows[i];await c.query('INSERT INTO season_tasks(id,season_id,category,title,description,image_url,difficulty,xp_reward,source_type,target_count,starts_at,ends_at,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,(($11||\'-01\')::timestamp AT TIME ZONE \'Europe/Warsaw\'),((($11||\'-01\')::date+interval \'1 month\')::timestamp AT TIME ZONE \'Europe/Warsaw\'),$12)',[id+'-task-'+(i+1),id,t.category,t.title,t.description,t.image_url,t.difficulty,t.xp_reward,t.source_type,t.target_count,month,t.active])}
   await c.query('COMMIT');await audit(u.email,'season_duplicate',{sourceId,id,month,season_number:num});return json({ok:true,id,season_number:num})
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 }
 if(b.action!=='create')return json({error:'invalid'},400)
 const month=String(b.month??'');if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return json({error:'invalid_month'},400)
 const name=String(b.name??'').trim().slice(0,80),subtitle=String(b.subtitle??'').trim().slice(0,180),theme=String(b.theme??'neon-frontier').replace(/[^a-z0-9-]/g,'').slice(0,40),accent=/^#[0-9a-fA-F]{6}$/.test(String(b.accent))?String(b.accent):'#8b5cf6'
 if(!name)return json({error:'name_required'},400)
 const price=Number(b.premium_price??2100),count=Number(b.level_count??35),[yr,mo]=month.split('-').map(Number),num=Number(b.season_number??((yr-2026)*12+mo)),id='season-'+month,startAt=new Date(b.starts_at),endAt=new Date(b.ends_at)
 if(!Number.isInteger(price)||price<500||price>10000)return json({error:'invalid_price'},400)
 if(!Number.isInteger(count)||count<1||count>200||!Number.isInteger(num)||num<1||num>9999)return json({error:'invalid_season_config'},400)
 if(!Number.isFinite(startAt.getTime())||!Number.isFinite(endAt.getTime())||endAt<=startAt)return json({error:'invalid_season_dates'},400)
 const banner=validImage(b.banner_url);if(banner===undefined)return json({error:'invalid_image'},400)
 const c=await pool.connect();try{
  await c.query('BEGIN')
  const s=await c.query(`INSERT INTO season_definitions(id,season_number,name,subtitle,theme,accent,starts_at,ends_at,published,premium_price,banner_url,level_count)
   VALUES($1,$2,$3,$4,$5,$6,(($7||'-01')::timestamp AT TIME ZONE 'Europe/Warsaw'),((($7||'-01')::date+interval '1 month')::timestamp AT TIME ZONE 'Europe/Warsaw'),false,$8,$9,$10)
   ON CONFLICT(id) DO NOTHING RETURNING id`,[id,num,name,subtitle,theme,accent,startAt.toISOString(),endAt.toISOString(),price,banner,count])
  if(!s.rowCount){await c.query('ROLLBACK');return json({error:'season_exists'},409)}
  for(let level=1;level<=count;level++){const rewards=defaults(level,name,theme,count);await c.query('INSERT INTO season_levels(season_id,level,xp_required,free_reward,premium_reward) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)',[id,level,threshold(level),JSON.stringify(rewards.free),JSON.stringify(rewards.premium)])}
  await c.query('COMMIT');await audit(u.email,'season_create',{id,month,name,season_number:num,level_count:count});return json({ok:true,id})
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
}
