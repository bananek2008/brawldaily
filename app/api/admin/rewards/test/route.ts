import { randomInt } from 'node:crypto'
import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { getUser, isAdminEmail, audit } from '@/lib/server/session'
import { getRewardsProgramConfig } from '@/lib/server/rewards-program'

async function admin(){const user=await getUser();return user&&isAdminEmail(user.email)?user:null}
function weighted<T extends {weight?:number}>(items:T[]):T|null{
 if(!items.length)return null
 const total=items.reduce((sum,item)=>sum+(item.weight??1),0)
 let n=randomInt(Math.max(1,total))
 for(const item of items){n-=item.weight??1;if(n<0)return item}
 return items[items.length-1]
}
export async function POST(req:Request){
 const user=await admin()
 if(!user)return json({error:'forbidden'},403)
 const input=await body<{kind?:string}>(req)
 const config=await getRewardsProgramConfig()
 let rewards:any[]=[]
 if(input.kind==='drop'){
  const picked=weighted(config.dropPool)
  if(picked)rewards=[picked]
  const state=await pool.query("SELECT streak,last_drop_day,(now() AT TIME ZONE 'Europe/Warsaw')::date::text AS today,((now() AT TIME ZONE 'Europe/Warsaw')::date-1)::text AS yesterday FROM reward_program_state WHERE user_id=$1",[user.id])
  const current=state.rows[0]
  const nextStreak=current?.last_drop_day&&String(current.last_drop_day).slice(0,10)===current.yesterday?Number(current.streak)+1:1
  const streakReward=config.streakMilestones[String(nextStreak)]??(nextStreak%30===0?config.streakMilestones['30']:undefined)
  if(streakReward)rewards.push(streakReward)
 }else if(input.kind==='box'){
  const picked=weighted(config.boxPool)
  if(picked)rewards=picked.rewards
 }else return json({error:'invalid_kind'},400)
 if(!rewards.length)return json({error:'empty_pool'},409)
 await audit(user.email,'reward_test_preview',{kind:input.kind,rewards:rewards.map(r=>r.itemId??r.type)})
 return json({ok:true,test:true,kind:input.kind,rewards})
}
