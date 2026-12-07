import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { ensureSeasonFeaturesSchema } from '@/lib/server/seasons-features'
import { rateLimit } from '@/lib/server/session'

async function pendingFor(userId:string,seasonId?:string){
 const seasons=await pool.query(`SELECT d.id,d.season_number,d.name,d.ends_at,p.xp_total,
  EXISTS(SELECT 1 FROM season_premium_purchases pm WHERE pm.user_id=$1 AND pm.season_id=d.id) premium
  FROM season_definitions d JOIN season_progress p ON p.season_id=d.id AND p.user_id=$1
  WHERE d.published=true AND d.ends_at<=now() AND p.xp_total>0 AND ($2::text IS NULL OR d.id=$2)
  ORDER BY d.ends_at DESC LIMIT 30`,[userId,seasonId??null])
 for(const season of seasons.rows){
  const [levels,claims]=await Promise.all([
   pool.query('SELECT level,xp_required,free_reward,premium_reward FROM season_levels WHERE season_id=$1 AND xp_required<=$2 ORDER BY level',[season.id,season.xp_total]),
   pool.query('SELECT level,track FROM season_reward_claims WHERE user_id=$1 AND season_id=$2',[userId,season.id])
  ])
  const done=new Set(claims.rows.map((x:any)=>x.level+':'+x.track)),rewards:any[]=[]
  for(const l of levels.rows){if(!done.has(l.level+':free'))rewards.push({level:l.level,track:'free',...l.free_reward});if(season.premium&&!done.has(l.level+':premium'))rewards.push({level:l.level,track:'premium',...l.premium_reward})}
  if(rewards.length)return {season,rewards}
 }
 return null
}
export const GET=withUser(async user=>{await ensureSeasonFeaturesSchema();return json(await pendingFor(user.id))})
export const POST=withUser(async(user,req)=>{
 await ensureSeasonFeaturesSchema()
 if(!rateLimit('season-end-claim:'+user.id,5,60000))return json({error:'rate_limited'},429)
 const b=await req.json().catch(()=>({})),seasonId=String(b.seasonId??'')
 if(!seasonId||seasonId.length>100)return json({error:'invalid_season'},400)
 const c=await pool.connect()
 try{
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+user.id])
  const pending=await pendingFor(user.id,seasonId)
  if(!pending){await c.query('ROLLBACK');return json({error:'nothing_to_claim'},404)}
  let balance=Number((await c.query('SELECT COALESCE(sum(amount),0)::int b FROM bc_ledger WHERE user_id=$1',[user.id])).rows[0].b),claimed=0
  for(const reward of pending.rewards){
   const claim=await c.query('INSERT INTO season_reward_claims(user_id,season_id,level,track) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING 1',[user.id,seasonId,reward.level,reward.track])
   if(!claim.rowCount)continue
   if(reward.type==='brawlcoins'){
    const amount=Number(reward.amount);if(!Number.isInteger(amount)||amount<0||amount>100000)throw new Error('Invalid season reward amount')
    if(amount>0){balance+=amount;await c.query(`INSERT INTO bc_ledger(user_id,amount,reason,source_type,source_id,idempotency_key,balance_after,actor) VALUES($1,$2,$3,'season',$4,$5,$6,'system') ON CONFLICT(idempotency_key) DO NOTHING`,[user.id,amount,'Season reward '+reward.level+': '+reward.name,seasonId,'season-reward:'+user.id+':'+seasonId+':'+reward.level+':'+reward.track,balance])}
   }else{
    let cosmeticId=String(reward.cosmetic_id??'')
    if(cosmeticId){const exists=await c.query('SELECT id FROM season_cosmetics WHERE id=$1',[cosmeticId]);if(!exists.rowCount)cosmeticId=''}
    if(!cosmeticId){cosmeticId='season-'+seasonId+'-level-'+reward.level+'-'+reward.track;const rarity=['common','rare','epic','legendary','exclusive'].includes(String(reward.rarity))?String(reward.rarity):'rare';await c.query(`INSERT INTO season_cosmetics(id,season_id,name,description,category,rarity,image_url) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING`,[cosmeticId,seasonId,String(reward.name),String(reward.description??''),String(reward.type??'decoration'),rarity,reward.image_url??null])}
    await c.query('INSERT INTO season_entitlements(user_id,season_id,level,track,reward_type,reward_name,metadata,cosmetic_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(user_id,season_id,level,track) DO NOTHING',[user.id,seasonId,reward.level,reward.track,String(reward.type),String(reward.name),JSON.stringify(reward),cosmeticId])
   }
   claimed++
  }
  await c.query('COMMIT');return json({ok:true,claimed,season:pending.season.name})
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
})
