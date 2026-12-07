import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { ensureSeasonFeaturesSchema } from '@/lib/server/seasons-features'
import { rateLimit } from '@/lib/server/session'
export const POST=withUser(async(user,req)=>{
 await ensureSeasonFeaturesSchema(); if(!rateLimit(`season-claim:${user.id}`,30,60000))return json({error:'rate_limited'},429)
 const b=await req.json().catch(()=>({})); const level=Number(b.level),track=b.track==='premium'?'premium':'free'
 if(!Number.isInteger(level)||level<1||level>200)return json({error:'invalid'},400)
 const c=await pool.connect();try{
  await c.query('BEGIN'); await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`bc:${user.id}`])
  const s=await c.query(`SELECT id,level_count FROM season_definitions WHERE published=true AND paused=false AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 1`)
  if(!s.rows[0]){await c.query('ROLLBACK');return json({error:'no_season'},404)} const sid=s.rows[0].id
  if(level>Number(s.rows[0].level_count)){await c.query('ROLLBACK');return json({error:'invalid_level'},400)}
  if(track==='premium'){const p=await c.query('SELECT 1 FROM season_premium_purchases WHERE user_id=$1 AND season_id=$2',[user.id,sid]);if(!p.rowCount){await c.query('ROLLBACK');return json({error:'premium_required'},403)}}
  const [pr,r]=await Promise.all([c.query('SELECT xp_total FROM season_progress WHERE user_id=$1 AND season_id=$2',[user.id,sid]),c.query('SELECT xp_required,free_reward,premium_reward FROM season_levels WHERE season_id=$1 AND level=$2',[sid,level])])
  if(!r.rows[0]||Number(pr.rows[0]?.xp_total??0)<Number(r.rows[0].xp_required)){await c.query('ROLLBACK');return json({error:'level_locked'},409)}
  const reward=track==='free'?r.rows[0].free_reward:r.rows[0].premium_reward
  const claim=await c.query('INSERT INTO season_reward_claims(user_id,season_id,level,track) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING 1',[user.id,sid,level,track])
  if(!claim.rowCount){await c.query('ROLLBACK');return json({error:'already_claimed'},409)}
  if(reward.type==='brawlcoins'){
   const bal=await c.query('SELECT COALESCE(sum(amount),0)::int b FROM bc_ledger WHERE user_id=$1',[user.id]);const after=Number(bal.rows[0].b)+Number(reward.amount)
   await c.query(`INSERT INTO bc_ledger(user_id,amount,reason,source_type,source_id,idempotency_key,balance_after,actor) VALUES($1,$2,$3,'season',$4,$5,$6,'system')`,[user.id,reward.amount,`Season ${level}: ${reward.name}`,sid,`season-reward:${user.id}:${sid}:${level}:${track}`,after])
  }else {
   let cosmeticId=String(reward.cosmetic_id??'')
   if(cosmeticId){
    const catalog=await c.query("SELECT id FROM season_cosmetics WHERE id=$1 AND active=true FOR SHARE",[cosmeticId])
    if(!catalog.rowCount){await c.query('ROLLBACK');return json({error:'reward_unavailable'},409)}
   }else{
    cosmeticId='season-'+sid+'-level-'+level+'-'+track
    const category=String(reward.type??'decoration')
    const rarity=['common','rare','epic','legendary','exclusive'].includes(String(reward.rarity))?String(reward.rarity):'rare'
    await c.query("INSERT INTO season_cosmetics(id,season_id,name,description,category,rarity,image_url) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,category=EXCLUDED.category,rarity=EXCLUDED.rarity,image_url=COALESCE(EXCLUDED.image_url,season_cosmetics.image_url)",
     [cosmeticId,sid,String(reward.name),String(reward.description??''),category,rarity,reward.image_url??null])
   }
   await c.query('INSERT INTO season_entitlements(user_id,season_id,level,track,reward_type,reward_name,metadata,cosmetic_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[user.id,sid,level,track,reward.type,reward.name,JSON.stringify(reward),cosmeticId])
  }
  await c.query('COMMIT');return json({ok:true,reward})
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
})
