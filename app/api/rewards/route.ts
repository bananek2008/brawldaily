import { withUser, json, body } from '@/lib/server/api'
import { ensureRewardsSchema, rewardsState, openReward, exchangeFragments } from '@/lib/server/rewards'
export const GET=withUser(async user=>{await ensureRewardsSchema();return json(await rewardsState(user.id))})
export const POST=withUser(async(user,req)=>{
 const input=await body<{action?:string;kind?:string}>(req)
 if(input.action==='open'&&(input.kind==='drop'||input.kind==='box'||input.kind==='crafted_box')){
  const result=await openReward(user.id,input.kind)
  if('error' in result)return json(result,409)
  return json(result)
 }
 if(input.action==='exchange_fragments'){
  const result=await exchangeFragments(user.id)
  if('error' in result)return json(result,400)
  return json(result)
 }
 return json({error:'invalid_action'},400)
})
