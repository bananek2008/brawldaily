import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { ensureSeasonFeaturesSchema, getTaskProgress, taskPeriod } from '@/lib/server/seasons-features'
import { rateLimit } from '@/lib/server/session'

const CAPS:Record<string,number>={daily:45,weekly:160,seasonal:400,special:120}
async function activeSeason(client:any){const r=await client.query("SELECT id,ends_at FROM season_definitions WHERE published=true AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 1");return r.rows[0]??null}
export const GET=withUser(async user=>{
 await ensureSeasonFeaturesSchema()
 const c=await pool.connect()
 try{
  const season=await activeSeason(c);if(!season)return json({season:null,tasks:[]})
  await c.query("INSERT INTO activity(user_id,kind,day) VALUES($1,'login',(now() AT TIME ZONE 'Europe/Warsaw')::date) ON CONFLICT DO NOTHING",[user.id])
  const tasks=await c.query("SELECT t.*,CASE WHEN category='daily' THEN (date_trunc('day',now() AT TIME ZONE 'Europe/Warsaw')+interval '1 day') AT TIME ZONE 'Europe/Warsaw' WHEN category='weekly' THEN (date_trunc('week',now() AT TIME ZONE 'Europe/Warsaw')+interval '1 week') AT TIME ZONE 'Europe/Warsaw' ELSE ends_at END period_ends_at FROM season_tasks t WHERE season_id=$1 AND active=true AND starts_at<=now() AND ends_at>now() ORDER BY CASE category WHEN 'daily' THEN 1 WHEN 'weekly' THEN 2 WHEN 'seasonal' THEN 3 ELSE 4 END,CASE WHEN category='seasonal' AND right(id,2) ~ '^[0-9]{2},title",[season.id])
  const claims=await c.query("SELECT task_id,period_key FROM season_task_claims WHERE user_id=$1 AND season_id=$2",[user.id,season.id])
  const set=new Set(claims.rows.map((x:any)=>x.task_id+':'+x.period_key))
  const rows=[]
  let seasonalUnlocked=true
  for(const t of tasks.rows){const key=taskPeriod(t.category,t.id),claimed=set.has(t.id+':'+key),sequential=t.category==='seasonal'&&/-seasonal-\\d{2}$/.test(t.id),locked=sequential&&!seasonalUnlocked;const progress=locked?0:await getTaskProgress(c,user.id,t,key);rows.push({...t,period_key:key,progress,claimed,locked,complete:!locked&&progress>=Number(t.target_count)});if(sequential&&!claimed)seasonalUnlocked=false}
  return json({season,tasks:rows})
 }finally{c.release()}
})
export const POST=withUser(async(user,req)=>{
 await ensureSeasonFeaturesSchema()
 if(!rateLimit('season-task-claim:'+user.id,30,60000))return json({error:'rate_limited'},429)
 const b=await req.json().catch(()=>({}));const id=String(b.taskId??'')
 if(!id||id.length>120)return json({error:'invalid_task'},400)
 const c=await pool.connect()
 try{
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['season-xp:'+user.id])
  const s=await activeSeason(c);if(!s){await c.query('ROLLBACK');return json({error:'no_season'},404)}
  const found=await c.query("SELECT * FROM season_tasks WHERE id=$1 AND season_id=$2 AND active=true AND starts_at<=now() AND ends_at>now() FOR SHARE",[id,s.id])
  const t=found.rows[0];if(!t){await c.query('ROLLBACK');return json({error:'task_unavailable'},404)}
  const sequential=String(t.id).match(/-seasonal-(\d{2})$/)
  if(t.category==='seasonal'&&sequential&&Number(sequential[1])>1){const previous=s.id+'-seasonal-'+String(Number(sequential[1])-1).padStart(2,'0');const priorClaim=await c.query("SELECT 1 FROM season_task_claims WHERE user_id=$1 AND season_id=$2 AND task_id=$3 AND period_key='season'",[user.id,s.id,previous]);if(!priorClaim.rowCount){await c.query('ROLLBACK');return json({error:'mission_locked'},409)}}
  const period=taskPeriod(t.category,t.id),progress=await getTaskProgress(c,user.id,t,period)
  if(progress<Number(t.target_count)){await c.query('ROLLBACK');return json({error:'not_complete',progress,target:t.target_count},409)}
  const used=await c.query("SELECT COALESCE(sum(xp),0)::int xp FROM season_task_claims WHERE user_id=$1 AND season_id=$2 AND task_id IN (SELECT id FROM season_tasks WHERE season_id=$2 AND category=$3) AND period_key=$4",[user.id,s.id,t.category,period])
  const cap=CAPS[t.category]??120,prior=Number(used.rows[0].xp),difficultyBonus=t.difficulty==='expert'?10:t.difficulty==='hard'?5:0
  const award=Math.max(0,Math.min(Number(t.xp_reward)+difficultyBonus,cap-prior))
  const ins=await c.query("INSERT INTO season_task_claims(user_id,task_id,season_id,period_key,xp) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING xp",[user.id,id,s.id,period,award])
  if(!ins.rowCount){await c.query('ROLLBACK');return json({error:'already_claimed'},409)}
  if(award>0){
   const event=await c.query("INSERT INTO season_xp_events(user_id,season_id,source_key,xp,source_type,period_category,period_key) VALUES($1,$2,$3,$4,'task',$5,$6) ON CONFLICT DO NOTHING RETURNING xp",[user.id,s.id,'season-task:'+id+':'+period,award,t.category,period])
   if(event.rowCount)await c.query("INSERT INTO season_progress(user_id,season_id,xp_total) VALUES($1,$2,$3) ON CONFLICT(user_id,season_id) DO UPDATE SET xp_total=season_progress.xp_total+EXCLUDED.xp_total,updated_at=now()",[user.id,s.id,award])
  }
  let bonus=0
  if(t.category==='daily'||t.category==='weekly'){
   const all=await c.query("SELECT count(*)::int total FROM season_tasks WHERE season_id=$1 AND category=$2 AND active=true AND starts_at<=now() AND ends_at>now()",[s.id,t.category])
   const done=await c.query("SELECT count(*)::int total FROM season_task_claims WHERE user_id=$1 AND season_id=$2 AND period_key=$3 AND task_id IN (SELECT id FROM season_tasks WHERE season_id=$2 AND category=$4)",[user.id,s.id,period,t.category])
   if(Number(all.rows[0].total)>0&&Number(done.rows[0].total)>=Number(all.rows[0].total)){
    const bonusKey='season-task-bonus:'+t.category+':'+period
    const capBonus=t.category==='daily'?10:30
    const bIns=await c.query("INSERT INTO season_xp_events(user_id,season_id,source_key,xp) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING xp",[user.id,s.id,bonusKey,capBonus])
    if(bIns.rowCount){await c.query("INSERT INTO season_progress(user_id,season_id,xp_total) VALUES($1,$2,$3) ON CONFLICT(user_id,season_id) DO UPDATE SET xp_total=season_progress.xp_total+EXCLUDED.xp_total,updated_at=now()",[user.id,s.id,capBonus]);bonus=capBonus}
   }
  }
  await c.query('COMMIT');return json({ok:true,xp:award,bonus})
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
})
 THEN right(id,2)::int ELSE 999 END,title",[season.id])
  const claims=await c.query("SELECT task_id,period_key FROM season_task_claims WHERE user_id=$1 AND season_id=$2",[user.id,season.id])
  const set=new Set(claims.rows.map((x:any)=>x.task_id+':'+x.period_key))
  const rows=[]
  let seasonalUnlocked=true
  for(const t of tasks.rows){const key=taskPeriod(t.category,t.id),claimed=set.has(t.id+':'+key),locked=t.category==='seasonal'&&!seasonalUnlocked;const progress=locked?0:await getTaskProgress(c,user.id,t,key);rows.push({...t,period_key:key,progress,claimed,locked,complete:!locked&&progress>=Number(t.target_count)});if(t.category==='seasonal'&&!claimed)seasonalUnlocked=false}
  return json({season,tasks:rows})
 }finally{c.release()}
})
export const POST=withUser(async(user,req)=>{
 await ensureSeasonFeaturesSchema()
 if(!rateLimit('season-task-claim:'+user.id,30,60000))return json({error:'rate_limited'},429)
 const b=await req.json().catch(()=>({}));const id=String(b.taskId??'')
 if(!id||id.length>120)return json({error:'invalid_task'},400)
 const c=await pool.connect()
 try{
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['season-xp:'+user.id])
  const s=await activeSeason(c);if(!s){await c.query('ROLLBACK');return json({error:'no_season'},404)}
  const found=await c.query("SELECT * FROM season_tasks WHERE id=$1 AND season_id=$2 AND active=true AND starts_at<=now() AND ends_at>now() FOR SHARE",[id,s.id])
  const t=found.rows[0];if(!t){await c.query('ROLLBACK');return json({error:'task_unavailable'},404)}
  const sequential=String(t.id).match(/-seasonal-(\d{2})$/)
  if(t.category==='seasonal'&&sequential&&Number(sequential[1])>1){const previous=s.id+'-seasonal-'+String(Number(sequential[1])-1).padStart(2,'0');const priorClaim=await c.query("SELECT 1 FROM season_task_claims WHERE user_id=$1 AND season_id=$2 AND task_id=$3 AND period_key='season'",[user.id,s.id,previous]);if(!priorClaim.rowCount){await c.query('ROLLBACK');return json({error:'mission_locked'},409)}}
  const period=taskPeriod(t.category,t.id),progress=await getTaskProgress(c,user.id,t,period)
  if(progress<Number(t.target_count)){await c.query('ROLLBACK');return json({error:'not_complete',progress,target:t.target_count},409)}
  const used=await c.query("SELECT COALESCE(sum(xp),0)::int xp FROM season_task_claims WHERE user_id=$1 AND season_id=$2 AND task_id IN (SELECT id FROM season_tasks WHERE season_id=$2 AND category=$3) AND period_key=$4",[user.id,s.id,t.category,period])
  const cap=CAPS[t.category]??120,prior=Number(used.rows[0].xp),difficultyBonus=t.difficulty==='expert'?10:t.difficulty==='hard'?5:0
  const award=Math.max(0,Math.min(Number(t.xp_reward)+difficultyBonus,cap-prior))
  const ins=await c.query("INSERT INTO season_task_claims(user_id,task_id,season_id,period_key,xp) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING xp",[user.id,id,s.id,period,award])
  if(!ins.rowCount){await c.query('ROLLBACK');return json({error:'already_claimed'},409)}
  if(award>0){
   const event=await c.query("INSERT INTO season_xp_events(user_id,season_id,source_key,xp,source_type,period_category,period_key) VALUES($1,$2,$3,$4,'task',$5,$6) ON CONFLICT DO NOTHING RETURNING xp",[user.id,s.id,'season-task:'+id+':'+period,award,t.category,period])
   if(event.rowCount)await c.query("INSERT INTO season_progress(user_id,season_id,xp_total) VALUES($1,$2,$3) ON CONFLICT(user_id,season_id) DO UPDATE SET xp_total=season_progress.xp_total+EXCLUDED.xp_total,updated_at=now()",[user.id,s.id,award])
  }
  let bonus=0
  if(t.category==='daily'||t.category==='weekly'){
   const all=await c.query("SELECT count(*)::int total FROM season_tasks WHERE season_id=$1 AND category=$2 AND active=true AND starts_at<=now() AND ends_at>now()",[s.id,t.category])
   const done=await c.query("SELECT count(*)::int total FROM season_task_claims WHERE user_id=$1 AND season_id=$2 AND period_key=$3 AND task_id IN (SELECT id FROM season_tasks WHERE season_id=$2 AND category=$4)",[user.id,s.id,period,t.category])
   if(Number(all.rows[0].total)>0&&Number(done.rows[0].total)>=Number(all.rows[0].total)){
    const bonusKey='season-task-bonus:'+t.category+':'+period
    const capBonus=t.category==='daily'?10:30
    const bIns=await c.query("INSERT INTO season_xp_events(user_id,season_id,source_key,xp) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING xp",[user.id,s.id,bonusKey,capBonus])
    if(bIns.rowCount){await c.query("INSERT INTO season_progress(user_id,season_id,xp_total) VALUES($1,$2,$3) ON CONFLICT(user_id,season_id) DO UPDATE SET xp_total=season_progress.xp_total+EXCLUDED.xp_total,updated_at=now()",[user.id,s.id,capBonus]);bonus=capBonus}
   }
  }
  await c.query('COMMIT');return json({ok:true,xp:award,bonus})
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
})
