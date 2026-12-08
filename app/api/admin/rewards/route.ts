import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { getUser, isAdminEmail, audit } from '@/lib/server/session'
import { ensureMarketSchema } from '@/lib/server/market'
import { ensureRewardsProgramSchema, getRewardsProgramConfig, validateRewardsProgramConfig } from '@/lib/server/rewards-program'

async function admin(){const user=await getUser();return user&&isAdminEmail(user.email)?user:null}
export async function GET(){
 const user=await admin()
 if(!user)return json({error:'forbidden'},403)
 await ensureRewardsProgramSchema()
 return json({config:await getRewardsProgramConfig()})
}
export async function POST(req:Request){
 const user=await admin()
 if(!user)return json({error:'forbidden'},403)
 const input=await body<{config?:unknown}>(req)
 if(!validateRewardsProgramConfig(input.config))return json({error:'invalid_config'},400)
 await ensureRewardsProgramSchema()
 await ensureMarketSchema()
 const itemIds:string[]=[]
 const add=(r:any)=>{if(r?.type==='item'&&r.itemId)itemIds.push(r.itemId)}
 for(const r of input.config.dropPool)add(r)
 for(const x of input.config.boxPool)for(const r of x.rewards)add(r)
 add(input.config.firstLogin.reward)
 for(const r of input.config.calendar)add(r)
 for(const x of Object.values(input.config.luckyDays) as any[])add(x.reward)
 for(const r of Object.values(input.config.streakMilestones))add(r)
 add(input.config.chain.reward);for(const r of input.config.weekend.rewards)add(r)
 for(const m of input.config.milestones)add(m.reward)
 for(const v of input.config.vault)add(v.reward)
 if(itemIds.length){
  const found=await pool.query('SELECT id FROM market_items WHERE id=ANY($1::text[]) AND active=true',[Array.from(new Set(itemIds))])
  if(found.rowCount!==new Set(itemIds).size)return json({error:'invalid_reward_item'},400)
 }
 await pool.query("UPDATE reward_program_config SET config=$1::jsonb,updated_at=now() WHERE config_key='main'",[JSON.stringify(input.config)])
 await audit(user.email,'rewards_program_config_update',{calendarDays:input.config.calendar.length,vaultItems:input.config.vault.length,milestones:input.config.milestones.length})
 return json({ok:true})
}
