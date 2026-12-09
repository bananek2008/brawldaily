import {randomInt,randomUUID} from 'node:crypto'
import {pool} from '@/lib/db'
import {body,json} from '@/lib/server/api'
import {getUser,isTesterUser,audit,rateLimit} from '@/lib/server/session'
import {credit} from '@/lib/server/engine'
import {ensureMarketSchema} from '@/lib/server/market'
import {ensureRewardsSchema,grantReward,type Reward} from '@/lib/server/rewards'
import {getRewardsProgramConfig,ensureRewardsProgramSchema} from '@/lib/server/rewards-program'

async function tester(){const user=await getUser();if(!user)return null;const role=await isTesterUser(user.id);return role.tester?user:null}
function pickWeighted<T extends {weight?:number}>(items:T[]):T|null{if(!items.length)return null;const total=items.reduce((n,x)=>n+(x.weight??1),0);let r=randomInt(Math.max(1,total));for(const x of items){r-=x.weight??1;if(r<0)return x}return items[items.length-1]}
const validTypes=['bc','keys','fragments','box'] as const
export async function GET(){const user=await tester();if(!user)return json({error:'forbidden'},403);await ensureRewardsSchema();await ensureMarketSchema();const [balance,wallet,claims,items,linked,snapshot,ledger,rewardHistory,missionClaims]=await Promise.all([
 pool.query('SELECT COALESCE(sum(amount),0)::int AS balance FROM bc_ledger WHERE user_id=$1',[user.id]),
 pool.query('SELECT brawl_keys,brawl_boxes,box_fragments FROM reward_wallets WHERE user_id=$1',[user.id]),
 pool.query('SELECT count(*)::int AS claims FROM reward_claims WHERE user_id=$1',[user.id]),
 pool.query("SELECT count(*)::int AS items FROM market_purchases WHERE user_id=$1",[user.id]),
 pool.query('SELECT name,tag,trophies,last_sync_at,sync_count FROM linked_accounts WHERE "userId"=$1',[user.id]),
 pool.query('SELECT trophies,highest_trophies,exp_points,victories,created_at FROM snapshots WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1',[user.id]),
 pool.query('SELECT amount,reason,source_type,created_at FROM bc_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 12',[user.id]),
 pool.query('SELECT source,rewards,created_at FROM reward_claims WHERE user_id=$1 ORDER BY created_at DESC LIMIT 12',[user.id]),
 pool.query('SELECT count(*)::int AS claims FROM mission_claims WHERE user_id=$1',[user.id])
]);return json({balance:balance.rows[0].balance,wallet:wallet.rows[0]??{brawl_keys:0,brawl_boxes:0,box_fragments:0},claims:claims.rows[0].claims,purchases:items.rows[0].items,linkedAccount:linked.rows[0]??null,latestSnapshot:snapshot.rows[0]??null,ledger:ledger.rows,rewardHistory:rewardHistory.rows,missionClaims:missionClaims.rows[0].claims})}
export async function POST(req:Request){
 const user=await tester();if(!user)return json({error:'forbidden'},403)
 if(!rateLimit('tester-tools:'+user.id,40,60_000))return json({error:'rate_limited'},429)
 const input=await body<any>(req);await ensureRewardsSchema();await ensureRewardsProgramSchema()
 try{
  if(input.action==='currency'){
   const currency=String(input.currency??'');const amount=Number(input.amount);const direction=input.direction==='remove'?-1:1
   if(!Number.isSafeInteger(amount)||amount<1||amount>100000)return json({error:'invalid_amount'},400)
   if(currency==='xp'){
    const c=await pool.connect();let value:number|undefined
    try{await c.query('BEGIN');const r=await c.query(`UPDATE snapshots SET exp_points=GREATEST(0,exp_points+$2),created_at=now() WHERE ctid=(SELECT ctid FROM snapshots WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1) RETURNING exp_points`,[user.id,amount*direction]);if(!r.rowCount){await c.query('ROLLBACK');return json({error:'snapshot_required'},409)}value=Number(r.rows[0].exp_points);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
    await audit(user.email,'tester_xp_adjust',{amount:amount*direction,value});return json({ok:true,value})
   }
   if(currency==='bc'){
    const result=await credit({userId:user.id,amount:amount*direction,reason:'Korekta trybu testera',sourceType:'admin',sourceId:user.email,idempotencyKey:'tester:'+user.id+':'+randomUUID(),actor:user.email})
    await audit(user.email,'tester_currency_adjust',{currency,amount:amount*direction});return json({ok:true,balance:result.balance})
   }
   if(!validTypes.includes(currency as any)||currency==='bc')return json({error:'invalid_currency'},400)
   const col=currency==='keys'?'brawl_keys':currency==='box'?'brawl_boxes':'box_fragments'
   const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+user.id]);if(direction<0){const r=await c.query('UPDATE reward_wallets SET '+col+'='+col+'-$2,updated_at=now() WHERE user_id=$1 AND '+col+'>=$2 RETURNING '+col,[user.id,amount]);if(!r.rowCount){await c.query('ROLLBACK');return json({error:'insufficient'},409)}}else await c.query('INSERT INTO reward_wallets(user_id,'+col+') VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET '+col+'=reward_wallets.'+col+'+$2,updated_at=now()',[user.id,amount]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
   await audit(user.email,'tester_currency_adjust',{currency,amount:amount*direction});return json({ok:true})
  }
  if(input.action==='stat'){
   const stat=String(input.stat??'');const amount=Number(input.amount);const direction=input.direction==='remove'?-1:1
   const columns:Record<string,string>={trophies:'trophies',highest_trophies:'highest_trophies',victories:'victories'}
   const column=columns[stat]
   if(!column||!Number.isSafeInteger(amount)||amount<1||amount>100000)return json({error:'invalid_stat'},400)
   const c=await pool.connect();let value:number|undefined
   try{await c.query('BEGIN');const valueExpr=stat==='highest_trophies'?'GREATEST(trophies,0,highest_trophies+$2)':'GREATEST(0,'+column+'+$2)';const sql='UPDATE snapshots SET '+column+'='+valueExpr+',created_at=now() WHERE ctid=(SELECT ctid FROM snapshots WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1) RETURNING '+column;const r=await c.query(sql,[user.id,amount*direction]);if(!r.rowCount){await c.query('ROLLBACK');return json({error:'snapshot_required'},409)}value=Number(r.rows[0][column]);if(stat==='trophies')await c.query('UPDATE snapshots SET highest_trophies=GREATEST(highest_trophies,trophies) WHERE ctid=(SELECT ctid FROM snapshots WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1)',[user.id]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
   await audit(user.email,'tester_stat_adjust',{stat,amount:amount*direction,value});return json({ok:true,value})
  }
  if(input.action==='open'){
   const kind=input.kind==='box'?'box':input.kind==='drop'?'drop':null;if(!kind)return json({error:'invalid_kind'},400)
   const config=await getRewardsProgramConfig();const picked=kind==='drop'?pickWeighted(config.dropPool):pickWeighted(config.boxPool)
   const rewards:Reward[]=kind==='drop'?(picked?[picked as Reward]:[]):(picked?(picked as any).rewards:[])
   if(!rewards.length)return json({error:'empty_pool'},409)
   if(input.mode!=='grant'){
    await audit(user.email,'tester_reward_simulation',{kind,rewards:rewards.map(x=>x.itemId??x.type)})
    return json({ok:true,test:true,granted:false,rewards})
   }
   const c=await pool.connect();let actual:Reward[]=[]
   try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+user.id]);await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+user.id]);const key='tester-open:'+randomUUID();for(let i=0;i<rewards.length;i++)actual.push(await grantReward(c,user.id,rewards[i],key+':'+i));await c.query('INSERT INTO reward_claims(user_id,claim_key,source,rewards) VALUES($1,$2,$3,$4)',[user.id,key,'tester_'+kind,JSON.stringify(actual)]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
   await audit(user.email,'tester_reward_grant',{kind,rewards:actual.map(x=>x.itemId??x.type)})
   return json({ok:true,test:true,granted:true,rewards:actual})
  }
  if(input.action==='grant'){
   const reward=input.reward as Reward
   if(!reward||!['bc','keys','fragments','box','item'].includes(reward.type)||!Number.isSafeInteger(reward.amount)||reward.amount<1||reward.amount>10000||typeof reward.label!=='string'||reward.label.length>80||typeof reward.emoji!=='string'||reward.emoji.length>16||(reward.type==='item'&&(reward.amount!==1||typeof reward.itemId!=='string')))return json({error:'invalid_reward'},400)
   const c=await pool.connect();let actual:Reward={type:'bc',amount:1,label:'',emoji:''}
   try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+user.id]);await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+user.id]);const key='tester-grant:'+randomUUID();actual=await grantReward(c,user.id,reward,key);await c.query('INSERT INTO reward_claims(user_id,claim_key,source,rewards) VALUES($1,$2,$3,$4)',[user.id,key,'tester_grant',JSON.stringify([actual])]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
   await audit(user.email,'tester_direct_reward',{reward:actual.itemId??actual.type,amount:actual.amount});return json({ok:true,rewards:[actual]})
  }
  if(input.action==='reset'){
   if(input.confirmation!=='RESET')return json({error:'confirmation_required'},400)
   const tables=['market_purchases','market_bundle_purchases','market_collection_claims','market_loadouts','reward_claims','reward_inventory_items','reward_wallets','reward_program_state','mission_claims','user_achievements','bc_ledger','activity','snapshots','battles','favorites','season_progress','season_xp_events','season_premium_purchases','season_entitlements','season_cosmetic_loadouts','season_task_claims','season_reward_claims','season_claims']
   const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+user.id]);for(const table of tables){const exists=await c.query("SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name='user_id'",[table]);if(exists.rowCount)await c.query('DELETE FROM '+table+' WHERE user_id=$1',[user.id])}const friends=await c.query("SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='friendships' AND column_name='requester'");if(friends.rowCount)await c.query('DELETE FROM friendships WHERE requester=$1 OR addressee=$1',[user.id]);const linked=await c.query("SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='linked_accounts' AND column_name='userId'");if(linked.rowCount)await c.query('DELETE FROM linked_accounts WHERE "userId"=$1',[user.id]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
   await audit(user.email,'tester_account_progress_reset',{preservedAccount:true});return json({ok:true})
  }
  return json({error:'invalid_action'},400)
 }catch(e:any){const code=e?.message??'server_error';const status=code==='insufficient'?409:code==='daily_cap'?409:400;return json({error:code},status)}
}
