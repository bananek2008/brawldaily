import { withUser, json, body } from '@/lib/server/api'
import { openReward, exchangeFragments } from '@/lib/server/rewards'
import { claimProgramReward, getRewardsProgramConfig, rewardsProgramState } from '@/lib/server/rewards-program'
import { rateLimit } from '@/lib/server/session'

export const GET=withUser(async user=>json(await rewardsProgramState(user.id)))
export const POST=withUser(async(user,req)=>{
  if(!rateLimit('rewards:'+user.id,20,60_000))return json({error:'rate_limited'},429)
  const input=await body<{action?:string;kind?:string;id?:string}>(req)
  let result:any
  if(input.action==='open'&&input.kind==='drop')result=await claimProgramReward(user.id,'daily_drop')
  else if(input.action==='open'&&input.kind==='crafted_box'){const config=await getRewardsProgramConfig();result=await openReward(user.id,'crafted_box',config.boxPool)}
  else if(input.action==='exchange_fragments'){
    const config=await getRewardsProgramConfig()
    result=await exchangeFragments(user.id,config.fragmentGoal)
  }else if(['first_login','calendar','lucky_day','daily_chain','weekend','milestone','vault'].includes(input.action??'')){
    result=await claimProgramReward(user.id,input.action!,input.id)
  }else return json({error:'invalid_action'},400)
  if(result?.error){
    const status=result.error==='not_found'?404:result.error==='not_ready'||result.error==='activity_required'||result.error==='not_enough_fragments'||result.error==='not_enough_keys'?409:result.error==='daily_cap'?429:result.error==='not_configured'||result.error==='not_available'||result.error==='calendar_unavailable'?409:result.error==='already_claimed'||result.error==='already_owned_item'||result.error==='reward_item_unavailable'?409:400
    return json(result,status)
  }
  return json(result)
})
