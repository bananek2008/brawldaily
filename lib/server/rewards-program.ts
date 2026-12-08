import 'server-only'
import { pool } from '@/lib/db'
import { MISSIONS } from '@/lib/missions'
import { computeProgress, EconomyError, DAILY_BC_CAP } from '@/lib/server/engine'
import { grantReward, ensureRewardsSchema, rewardsState, dropPool, boxPool, pickWeighted, RewardError, type Reward } from '@/lib/server/rewards'

export type RewardsProgramConfig={
  fragmentGoal:number
  dropPool:Reward[]
  boxPool:Array<{weight:number;rewards:Reward[]}>
  firstLogin:{enabled:boolean;reward:Reward|null}
  calendar:Reward[]
  luckyDays:Record<string,{title:string;description:string;reward:Reward|null}>
  streakMilestones:Record<string,Reward>
  chain:{missionIds:string[];reward:Reward|null}
  weekend:{enabled:boolean;minimumWeeklyClaims:number;rewards:Reward[]}
  milestones:Array<{id:string;threshold:number;reward:Reward}>
  vault:Array<{id:string;name:string;description:string;emoji:string;costKeys:number;reward:Reward;active:boolean}>
}
const DEFAULT_CONFIG:RewardsProgramConfig={
  fragmentGoal:10,
  dropPool:dropPool.map(r=>({...r})),
  boxPool:boxPool.map(rewards=>({weight:1,rewards})),
  firstLogin:{enabled:true,reward:{type:'bc',amount:1,label:'BrawlCoins',emoji:'🪙'}},
  calendar:Array.from({length:30},(_,i)=>i===6||i===20?{type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩'}:i===13||i===27?{type:'keys',amount:1,label:'BrawlDaily Keys',emoji:'🔑'}:i===29?{type:'box',amount:1,label:'BrawlDaily Box',emoji:'📦'}:{type:'bc',amount:1,label:'BrawlCoins',emoji:'🪙'}),
  luckyDays:{'5':{title:'Piątkowy Lucky Day',description:'Dodatkowy fragment BrawlDaily Box za aktywność.',reward:{type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩'}}},
  streakMilestones:{
    '1':{type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩'},
    '3':{type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩'},
    '5':{type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩'},
    '7':{type:'keys',amount:1,label:'BrawlDaily Keys',emoji:'🔑'},
    '14':{type:'box',amount:1,label:'BrawlDaily Box',emoji:'📦'},
    '21':{type:'keys',amount:1,label:'BrawlDaily Keys',emoji:'🔑'},
    '30':{type:'box',amount:1,label:'BrawlDaily Box',emoji:'📦'}
  },
  chain:{missionIds:['d-01','d-02','d-03'],reward:{type:'bc',amount:3,label:'BrawlCoins',emoji:'🪙'}},
  weekend:{enabled:true,minimumWeeklyClaims:3,rewards:[{type:'bc',amount:3,label:'BrawlCoins',emoji:'🪙'},{type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩'}]},
  milestones:[
    {id:'earned-1000',threshold:1000,reward:{type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩'}},
    {id:'earned-5000',threshold:5000,reward:{type:'keys',amount:1,label:'BrawlDaily Keys',emoji:'🔑'}},
    {id:'earned-25000',threshold:25000,reward:{type:'box',amount:1,label:'BrawlDaily Box',emoji:'📦'}}
  ],
  vault:[
    {id:'fragment-cache',name:'Skrzynia fragmentów',description:'Pakiet fragmentów do złożenia BrawlDaily Boxa.',emoji:'🧩',costKeys:3,reward:{type:'fragments',amount:5,label:'Fragmenty BrawlDaily Box',emoji:'🧩'},active:true},
    {id:'daily-box',name:'BrawlDaily Box',description:'Pełna skrzynka z losowym zestawem nagród.',emoji:'📦',costKeys:7,reward:{type:'box',amount:1,label:'BrawlDaily Box',emoji:'📦'},active:true},
    {id:'coin-cache',name:'Skarbiec BrawlCoins',description:'Mała paczka BrawlCoins. Nadal obowiązuje dzienny limit 800 BC.',emoji:'🪙',costKeys:10,reward:{type:'bc',amount:30,label:'BrawlCoins',emoji:'🪙'},active:true}
  ]
}
let ready:Promise<void>|null=null
export async function ensureRewardsProgramSchema(){
  await ensureRewardsSchema()
  if(!ready)ready=pool.query(`
    CREATE TABLE IF NOT EXISTS reward_program_config(config_key text PRIMARY KEY,config jsonb NOT NULL,updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS reward_program_state(
      user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
      streak integer NOT NULL DEFAULT 0 CHECK(streak>=0),
      last_drop_day date,
      calendar_started_on date,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `).then(async()=>{await pool.query("INSERT INTO reward_program_config(config_key,config) VALUES('main',$1::jsonb) ON CONFLICT(config_key) DO NOTHING",[JSON.stringify(DEFAULT_CONFIG)])}).then(()=>undefined).catch(e=>{ready=null;throw e})
  return ready
}
export async function getRewardsProgramConfig():Promise<RewardsProgramConfig>{
  await ensureRewardsProgramSchema()
  const r=await pool.query("SELECT config FROM reward_program_config WHERE config_key='main'")
  const stored=r.rows[0]?.config??{}
  const mergeRewards=(base:Reward[],saved?:Reward[])=>{const initial=Array.isArray(saved)?saved:base;const byId=new Map<string,Reward>();for(const r of initial)byId.set(r.itemId??`${r.type}:${r.label}:${r.amount}`,r);for(const r of base.filter(x=>x.type==='item'&&x.itemId&&(x.itemId.startsWith('pin-bd-')||x.itemId.startsWith('bdx-')))){if(!byId.has(r.itemId!))byId.set(r.itemId!,r)}return [...byId.values()]};
  const baseBoxes=DEFAULT_CONFIG.boxPool;const savedBoxes=stored.boxPool??[];const cosmeticBoxes=baseBoxes.filter(x=>x.rewards.some(r=>r.type==='item'&&r.itemId&&(r.itemId.startsWith('pin-bd-')||r.itemId.startsWith('spray-bd-')||r.itemId.startsWith('icon-bd-')||r.itemId.startsWith('title-bd-')||r.itemId.startsWith('theme-bd-')||r.itemId.startsWith('bdx-'))));const boxPool=[...savedBoxes,...cosmeticBoxes.filter(x=>!savedBoxes.some((y:any)=>y.rewards.some((a:Reward)=>x.rewards.some((b:Reward)=>a.itemId&&a.itemId===b.itemId))))];
  return {...DEFAULT_CONFIG,...stored,dropPool:mergeRewards(DEFAULT_CONFIG.dropPool,stored.dropPool),boxPool,streakMilestones:{...DEFAULT_CONFIG.streakMilestones,...(stored.streakMilestones??{})}}
}
function validReward(v:any):v is Reward{
  if(!v||typeof v!=='object'||!['bc','keys','fragments','box','item'].includes(v.type))return false
  if(!Number.isSafeInteger(v.amount)||v.amount<1||v.amount>10000||typeof v.label!=='string'||!v.label.trim()||v.label.length>80||typeof v.emoji!=='string'||v.emoji.length>16)return false
  if(v.weight!==undefined&&(!Number.isInteger(v.weight)||v.weight<1||v.weight>100000))return false
  if(v.rarity!==undefined&&!['common','rare','super_rare','epic','mythic','legendary','limited'].includes(v.rarity))return false
  if(v.type==='item'&&(v.amount!==1||typeof v.itemId!=='string'||!v.itemId.trim()||v.itemId.length>100))return false
  return true
}
export function validateRewardsProgramConfig(v:any):v is RewardsProgramConfig{
  if(!v||typeof v!=='object'||Array.isArray(v))return false
  if(!Number.isInteger(v.fragmentGoal)||v.fragmentGoal<1||v.fragmentGoal>100)return false
  if(!Array.isArray(v.dropPool)||v.dropPool.length<1||v.dropPool.length>100||!v.dropPool.every(validReward))return false
  if(!Array.isArray(v.boxPool)||v.boxPool.length<1||v.boxPool.length>50||!v.boxPool.every((x:any)=>x&&Number.isInteger(x.weight)&&x.weight>0&&x.weight<=100000&&Array.isArray(x.rewards)&&x.rewards.length>0&&x.rewards.length<=10&&x.rewards.every(validReward)))return false
  if(!v.firstLogin||typeof v.firstLogin.enabled!=='boolean'||(v.firstLogin.reward!==null&&!validReward(v.firstLogin.reward))||(v.firstLogin.enabled&&!v.firstLogin.reward))return false
  if(!Array.isArray(v.calendar)||(v.calendar.length!==0&&v.calendar.length!==30)||!v.calendar.every(validReward))return false
  if(!v.luckyDays||typeof v.luckyDays!=='object'||Array.isArray(v.luckyDays))return false
  for(const [day,item] of Object.entries(v.luckyDays)){if(!['0','1','2','3','4','5','6'].includes(day)||!item||typeof item!=='object'||typeof (item as any).title!=='string'||(item as any).title.length>80||typeof (item as any).description!=='string'||(item as any).description.length>200||((item as any).reward!==null&&!validReward((item as any).reward)))return false}
  if(!v.streakMilestones||typeof v.streakMilestones!=='object'||Array.isArray(v.streakMilestones))return false
  for(const [n,r] of Object.entries(v.streakMilestones)){if(!/^([1-9]|[1-2][0-9]|30)$/.test(n)||!validReward(r))return false}
  if(!v.chain||!Array.isArray(v.chain.missionIds)||v.chain.missionIds.length>10||new Set(v.chain.missionIds).size!==v.chain.missionIds.length||!v.chain.missionIds.every((x:any)=>typeof x==='string'&&MISSIONS.some(m=>m.id===x&&m.category==='daily'))||(v.chain.reward!==null&&!validReward(v.chain.reward)))return false
  if(!v.weekend||typeof v.weekend.enabled!=='boolean'||!Number.isInteger(v.weekend.minimumWeeklyClaims)||v.weekend.minimumWeeklyClaims<1||v.weekend.minimumWeeklyClaims>30||!Array.isArray(v.weekend.rewards)||v.weekend.rewards.length>10||!v.weekend.rewards.every(validReward)||(v.weekend.enabled&&v.weekend.rewards.length===0))return false
  if(!Array.isArray(v.milestones)||v.milestones.length>50||new Set(v.milestones.map((x:any)=>x?.id)).size!==v.milestones.length||!v.milestones.every((x:any)=>x&&typeof x.id==='string'&&/^[a-z0-9_-]{1,60}$/.test(x.id)&&Number.isSafeInteger(x.threshold)&&x.threshold>0&&x.threshold<=100000000&&validReward(x.reward)))return false
  if(!Array.isArray(v.vault)||v.vault.length>100||new Set(v.vault.map((x:any)=>x?.id)).size!==v.vault.length||!v.vault.every((x:any)=>x&&typeof x.id==='string'&&/^[a-z0-9_-]{1,60}$/.test(x.id)&&typeof x.name==='string'&&x.name.trim().length>0&&x.name.length<=80&&typeof x.description==='string'&&x.description.length<=300&&typeof x.emoji==='string'&&x.emoji.length<=16&&Number.isInteger(x.costKeys)&&x.costKeys>0&&x.costKeys<=10000&&typeof x.active==='boolean'&&validReward(x.reward)))return false
  return true
}
async function dateAndDow(client:any){
  const r=await client.query("SELECT (now() AT TIME ZONE 'Europe/Warsaw')::date::text AS day,extract(dow from now() AT TIME ZONE 'Europe/Warsaw')::int AS dow")
  return r.rows[0] as {day:string;dow:number}
}
async function grantClaim(userId:string,key:string,source:string,rewards:Reward[]){
  const c=await pool.connect()
  try{
    await c.query('BEGIN')
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+userId])
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+userId])
    const old=await c.query('SELECT rewards FROM reward_claims WHERE user_id=$1 AND claim_key=$2',[userId,key])
    if(old.rowCount){await c.query('ROLLBACK');return {error:'already_claimed'} as const}
    const actualRewards:Reward[]=[]
    for(let i=0;i<rewards.length;i++)actualRewards.push(await grantReward(c,userId,rewards[i],`reward:${userId}:${key}:${i}`))
    await c.query('INSERT INTO reward_claims(user_id,claim_key,source,rewards) VALUES($1,$2,$3,$4)',[userId,key,source,JSON.stringify(actualRewards)])
    await c.query('COMMIT')
    return {ok:true as const,rewards:actualRewards}
  }catch(e){await c.query('ROLLBACK').catch(()=>{});if(e instanceof EconomyError)return {error:e.message} as const;if(e instanceof RewardError)return {error:e.code} as const;throw e}
  finally{c.release()}
}
export async function claimProgramReward(userId:string,action:string,id?:string){
  await ensureRewardsProgramSchema()
  const config=await getRewardsProgramConfig()
  const c=await pool.connect()
  let day:string,dow:number
  try{const d=await dateAndDow(c);day=d.day;dow=d.dow}finally{c.release()}
  if(action==='daily_drop'){
    const client=await pool.connect()
    try{
      await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+userId]);await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+userId])
      const prior=await client.query('SELECT 1 FROM reward_claims WHERE user_id=$1 AND claim_key=$2',[userId,'daily-drop:'+day])
      if(prior.rowCount){await client.query('ROLLBACK');return {error:'already_claimed'} as const}
      const activity=await client.query(`SELECT count(*)::int AS n FROM mission_claims WHERE user_id=$1 AND mission_id LIKE 'd-%' AND claimed_at >= date_trunc('day',now() AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw'`,[userId])
      if(Number(activity.rows[0].n)<1){await client.query('ROLLBACK');return {error:'activity_required'} as const}
      const earnedToday=await client.query(`SELECT COALESCE(sum(amount),0)::int AS total FROM bc_ledger WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement','reward') AND (created_at AT TIME ZONE 'Europe/Warsaw')::date=(now() AT TIME ZONE 'Europe/Warsaw')::date`,[userId])
      const remaining=Math.max(0,DAILY_BC_CAP-Number(earnedToday.rows[0].total))
      const dropItemIds=Array.from(new Set(config.dropPool.filter(r=>r.type==='item'&&r.itemId).map(r=>r.itemId!)))
      const ownedDropRows=dropItemIds.length?await client.query('SELECT item_id FROM market_purchases WHERE user_id=$1 AND item_id=ANY($2::text[]) UNION SELECT item_id FROM reward_inventory_items WHERE user_id=$1 AND item_id=ANY($2::text[])',[userId,dropItemIds]):{rows:[] as any[]}
      const ownedDropItems=new Set(ownedDropRows.rows.map((x:any)=>x.item_id))
      const eligibleDrop=config.dropPool.filter(r=>(r.type!=='bc'||r.amount<=remaining)&&(r.type!=='item'||!r.itemId||!ownedDropItems.has(r.itemId)))
      if(!eligibleDrop.length){await client.query('ROLLBACK');return {error:'daily_cap'} as const}
      const state=await client.query('SELECT streak,last_drop_day FROM reward_program_state WHERE user_id=$1 FOR UPDATE',[userId])
      const previous=state.rows[0]?.last_drop_day?String(state.rows[0].last_drop_day).slice(0,10):null
      const yesterday=(await client.query("SELECT ($1::date-1)::text AS d",[day])).rows[0].d
      const streak=previous===yesterday?Number(state.rows[0].streak)+1:1
      const rewards:Reward[]=[pickWeighted(eligibleDrop)]
      const streakReward=config.streakMilestones[String(streak)]??(streak%30===0?config.streakMilestones['30']:undefined)
      if(streakReward)rewards.push(streakReward)
      const actualRewards:Reward[]=[]
      for(let i=0;i<rewards.length;i++)actualRewards.push(await grantReward(client,userId,rewards[i],`reward:${userId}:daily-drop:${day}:${i}`))
      await client.query('INSERT INTO reward_claims(user_id,claim_key,source,rewards) VALUES($1,$2,$3,$4)',[userId,'daily-drop:'+day,'drop',JSON.stringify(actualRewards)])
      await client.query(`INSERT INTO reward_program_state(user_id,streak,last_drop_day) VALUES($1,$2,$3)
        ON CONFLICT(user_id) DO UPDATE SET streak=EXCLUDED.streak,last_drop_day=EXCLUDED.last_drop_day,updated_at=now()`,[userId,streak,day])
      await client.query('COMMIT');return {ok:true as const,rewards:actualRewards,streak}
    }catch(e){await client.query('ROLLBACK').catch(()=>{});if(e instanceof EconomyError)return {error:e.message} as const;throw e}finally{client.release()}
  }
  if(action==='first_login'){
    if(!config.firstLogin.enabled||!config.firstLogin.reward)return {error:'not_configured'} as const
    return grantClaim(userId,'first-login:'+day,'first_login',[config.firstLogin.reward])
  }
  if(action==='calendar'){
    const client=await pool.connect()
    try{
      await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+userId])
      const row=await client.query('SELECT calendar_started_on FROM reward_program_state WHERE user_id=$1 FOR UPDATE',[userId])
      let start=row.rows[0]?.calendar_started_on
      if(!start){await client.query('INSERT INTO reward_program_state(user_id,calendar_started_on) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET calendar_started_on=COALESCE(reward_program_state.calendar_started_on,EXCLUDED.calendar_started_on)',[userId,day]);start=day}
      const elapsed=Number((await client.query('SELECT ($1::date-$2::date)::int AS n',[day,start])).rows[0].n)
      const index=config.calendar.length?((elapsed%config.calendar.length)+config.calendar.length)%config.calendar.length:0
      if(elapsed<0||!config.calendar.length){await client.query('ROLLBACK');return {error:'calendar_unavailable'} as const}
      await client.query('COMMIT')
      return grantClaim(userId,'calendar:'+day,'calendar',[config.calendar[index]])
    }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
  }
  if(action==='lucky_day'){
    const lucky=config.luckyDays[String(dow)]
    if(!lucky?.reward)return {error:'not_available'} as const
    const activity=await pool.query(`SELECT count(*)::int AS n FROM mission_claims WHERE user_id=$1 AND mission_id LIKE 'd-%' AND claimed_at >= date_trunc('day',now() AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw'`,[userId])
    if(Number(activity.rows[0].n)<1)return {error:'activity_required'} as const
    return grantClaim(userId,'lucky-day:'+day,'lucky_day',[lucky.reward])
  }
  if(action==='daily_chain'){
    if(!config.chain.reward||config.chain.missionIds.length===0)return {error:'not_configured'} as const
    const progress=await computeProgress(userId)
    if(!config.chain.missionIds.every(mid=>['ready','claimed'].includes(progress.items[mid]?.state)))return {error:'not_ready'} as const
    return grantClaim(userId,'daily-chain:'+day,'daily_chain',[config.chain.reward])
  }
  if(action==='weekend'){
    if(!config.weekend.enabled||!config.weekend.rewards.length||!(dow===0||dow===6))return {error:'not_available'} as const
    const count=await pool.query(`SELECT count(*)::int AS n FROM mission_claims WHERE user_id=$1 AND mission_id LIKE 'w-%' AND claimed_at >= date_trunc('week',now() AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw'`,[userId])
    if(count.rows[0].n<config.weekend.minimumWeeklyClaims)return {error:'not_ready'} as const
    const week=(await pool.query("SELECT to_char(date_trunc('week',now() AT TIME ZONE 'Europe/Warsaw'),'IYYY-IW') AS w")).rows[0].w
    return grantClaim(userId,'weekend:'+week,'weekend_chest',config.weekend.rewards)
  }
  if(action==='milestone'){
    const milestone=config.milestones.find(x=>x.id===id)
    if(!milestone)return {error:'not_found'} as const
    const earned=await pool.query("SELECT COALESCE(sum(amount),0)::bigint AS n FROM bc_ledger WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement','reward') AND source_id NOT LIKE 'reward:%:milestone:%'",[userId])
    if(Number(earned.rows[0].n)<milestone.threshold)return {error:'not_ready'} as const
    return grantClaim(userId,'milestone:'+milestone.id,'coin_milestone',[milestone.reward])
  }
  if(action==='vault'){
    const item=config.vault.find(x=>x.id===id&&x.active)
    if(!item)return {error:'not_found'} as const
    const client=await pool.connect()
    try{
      await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+userId]);await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+userId])
      const key='vault:'+item.id
      if((await client.query('SELECT 1 FROM reward_claims WHERE user_id=$1 AND claim_key=$2',[userId,key])).rowCount){await client.query('ROLLBACK');return {error:'already_claimed'} as const}
      const wallet=await client.query('SELECT brawl_keys FROM reward_wallets WHERE user_id=$1 FOR UPDATE',[userId])
      if(!wallet.rows[0]||Number(wallet.rows[0].brawl_keys)<item.costKeys){await client.query('ROLLBACK');return {error:'not_enough_keys'} as const}
      await client.query('UPDATE reward_wallets SET brawl_keys=brawl_keys-$2,updated_at=now() WHERE user_id=$1',[userId,item.costKeys])
      const actualReward=await grantReward(client,userId,item.reward,`reward:${userId}:${key}:0`)
      await client.query('INSERT INTO reward_claims(user_id,claim_key,source,rewards) VALUES($1,$2,$3,$4)',[userId,key,'vault',JSON.stringify([actualReward])])
      await client.query('COMMIT');return {ok:true as const,rewards:[actualReward]}
    }catch(e){await client.query('ROLLBACK').catch(()=>{});if(e instanceof EconomyError)return {error:e.message} as const;throw e}finally{client.release()}
  }
  return {error:'invalid_action'} as const
}
export async function rewardsProgramState(userId:string){
  await ensureRewardsProgramSchema()
  const [base,config,state,day,progress,earned,dailyEarned]=await Promise.all([
    rewardsState(userId),getRewardsProgramConfig(),
    pool.query('SELECT streak,last_drop_day,calendar_started_on FROM reward_program_state WHERE user_id=$1',[userId]),
    pool.query("SELECT (now() AT TIME ZONE 'Europe/Warsaw')::date::text AS day,extract(dow from now() AT TIME ZONE 'Europe/Warsaw')::int AS dow"),
    computeProgress(userId),
    pool.query("SELECT COALESCE(sum(amount),0)::bigint AS n FROM bc_ledger WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement','reward') AND source_id NOT LIKE 'reward:%:milestone:%'",[userId]),
    pool.query("SELECT COALESCE(sum(amount),0)::int AS total FROM bc_ledger WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement','reward') AND (created_at AT TIME ZONE 'Europe/Warsaw')::date=(now() AT TIME ZONE 'Europe/Warsaw')::date",[userId])
  ])
  const d=day.rows[0],st=state.rows[0]??{streak:0,last_drop_day:null,calendar_started_on:null}
  const dailyBcRemaining=Math.max(0,DAILY_BC_CAP-Number(dailyEarned.rows[0].total))
  const rewardPoolItemIds=Array.from(new Set([...config.dropPool,...config.boxPool.flatMap(x=>x.rewards)].filter(r=>r.type==='item'&&r.itemId).map(r=>r.itemId!)))
  const ownedPoolRows=rewardPoolItemIds.length?await pool.query('SELECT item_id FROM market_purchases WHERE user_id=$1 AND item_id=ANY($2::text[]) UNION SELECT item_id FROM reward_inventory_items WHERE user_id=$1 AND item_id=ANY($2::text[])',[userId,rewardPoolItemIds]):{rows:[] as any[]}
  const ownedPoolItems=new Set(ownedPoolRows.rows.map((x:any)=>x.item_id))
  const eligibleDropPool=config.dropPool.filter(r=>(r.type!=='bc'||r.amount<=dailyBcRemaining)&&(r.type!=='item'||!r.itemId||!ownedPoolItems.has(r.itemId)))
  const eligibleBoxPool=config.boxPool.filter(x=>x.rewards.every(r=>r.type!=='item'||!r.itemId||!ownedPoolItems.has(r.itemId))&&x.rewards.filter(r=>r.type==='bc').reduce((n,r)=>n+r.amount,0)<=dailyBcRemaining)
  const [weekClaims,dailyClaims]=await Promise.all([
    pool.query(`SELECT count(*)::int AS n FROM mission_claims WHERE user_id=$1 AND mission_id LIKE 'w-%' AND claimed_at >= date_trunc('week',now() AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw'`,[userId]),
    pool.query(`SELECT count(*)::int AS n FROM mission_claims WHERE user_id=$1 AND mission_id LIKE 'd-%' AND claimed_at >= date_trunc('day',now() AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw'`,[userId])
  ])
  const week=(await pool.query("SELECT to_char(date_trunc('week',now() AT TIME ZONE 'Europe/Warsaw'),'IYYY-IW') AS w")).rows[0].w
  const elapsedDays=st.calendar_started_on?Number((await pool.query('SELECT ($1::date-$2::date)::int AS n',[d.day,st.calendar_started_on])).rows[0].n):0
  const calendarIndex=config.calendar.length?((elapsedDays%config.calendar.length)+config.calendar.length)%config.calendar.length:0
  let calendarDates:any[]=[]
  if(config.calendar.length){
    const cycleOffset=Math.floor(Math.max(0,elapsedDays)/config.calendar.length)*config.calendar.length
    const cycleStart=(await pool.query('SELECT ($1::date+$2::int)::date::text AS day',[st.calendar_started_on??d.day,cycleOffset])).rows[0].day
    const dates=await pool.query('SELECT ($1::date+n)::date::text AS day,n::int AS idx FROM generate_series(0,$2::int-1) n',[cycleStart,config.calendar.length])
    calendarDates=dates.rows
  }
  const trackedKeys=[`daily-drop:${d.day}`,`calendar:${d.day}`,`first-login:${d.day}`,`lucky-day:${d.day}`,`daily-chain:${d.day}`,`weekend:${week}`,...calendarDates.map(x=>`calendar:${x.day}`),...config.milestones.map(m=>`milestone:${m.id}`),...config.vault.map(v=>`vault:${v.id}`)]
  const claimRows=await pool.query('SELECT claim_key FROM reward_claims WHERE user_id=$1 AND claim_key=ANY($2::text[])',[userId,trackedKeys])
  const claimed=new Set(claimRows.rows.map((x:any)=>x.claim_key))
  const vaultItemIds=config.vault.filter(v=>v.active&&v.reward.type==='item'&&v.reward.itemId).map(v=>v.reward.itemId!)
  const ownedVaultRows=vaultItemIds.length?await pool.query('SELECT item_id FROM reward_inventory_items WHERE user_id=$1 AND item_id=ANY($2::text[]) UNION SELECT item_id FROM market_purchases WHERE user_id=$1 AND item_id=ANY($2::text[])',[userId,vaultItemIds]):{rows:[] as any[]}
  const ownedVaultItems=new Set(ownedVaultRows.rows.map((x:any)=>x.item_id))
  const lucky=config.luckyDays[String(d.dow)]??null
  const luckyEntries=Object.entries(config.luckyDays).filter(([,x])=>!!x.reward)
  let nextLuckyDay:any=null
  if(luckyEntries.length){
    const next=luckyEntries.map(([dow,item])=>{let offset=(Number(dow)-d.dow+7)%7;if(offset===0&&claimed.has('lucky-day:'+d.day))offset=7;return {offset,item}}).sort((a,b)=>a.offset-b.offset)[0]
    const date=(await pool.query('SELECT ($1::date+$2::int)::date::text AS day',[d.day,next.offset])).rows[0].day
    nextLuckyDay={...next.item,date,daysUntil:next.offset}
  }
  const chainMissions=config.chain.missionIds.map(id=>{
    const mission=MISSIONS.find(m=>m.id===id)
    const p=progress.items[id]
    return {id,title:mission?.title??id,description:mission?.description??'',target:p?.target??mission?.target??0,value:p?.value??0,state:p?.state??'unavailable'}
  })
  const chainReady=!!config.chain.reward&&chainMissions.length>0&&chainMissions.every(m=>m.state==='ready'||m.state==='claimed')
  const streakMilestones=Object.entries(config.streakMilestones).map(([days,reward])=>({days:Number(days),reward,reached:Number(st.streak)>=Number(days)})).sort((a,b)=>a.days-b.days)
  const nextStreakMilestone=streakMilestones.find(m=>m.days>Number(st.streak))??(config.streakMilestones['30']?{days:(Math.floor(Number(st.streak)/30)+1)*30,reward:config.streakMilestones['30'],reached:false}:null)
  const calendarDays=calendarDates.map(x=>{
    const key='calendar:'+x.day
    const wasClaimed=claimed.has(key)
    const status=x.day<d.day?(wasClaimed?'claimed':'missed'):x.day===d.day?(wasClaimed?'claimed':'available'):'future'
    return {day:x.day,index:x.idx+1,reward:config.calendar[x.idx],status}
  })
  return {
    ...base,fragmentGoal:config.fragmentGoal,streak:Number(st.streak),
    dropClaimed:claimed.has('daily-drop:'+d.day),
    canDailyDrop:!claimed.has('daily-drop:'+d.day)&&Number(dailyClaims.rows[0].n)>0&&eligibleDropPool.length>0,
    canDailyBox:Number(base.wallet.brawl_boxes)>0&&eligibleBoxPool.length>0,
    calendarIndex,calendarReward:config.calendar[calendarIndex]??null,calendarClaimed:claimed.has('calendar:'+d.day),calendarDays,
    firstLoginAvailable:config.firstLogin.enabled&&!!config.firstLogin.reward&&!claimed.has('first-login:'+d.day),firstLoginReward:config.firstLogin.reward,
    luckyDay:lucky,luckyDayAvailable:!!lucky?.reward&&!claimed.has('lucky-day:'+d.day)&&Number(dailyClaims.rows[0].n)>0,luckyDayActivityRequired:!!lucky?.reward&&!claimed.has('lucky-day:'+d.day)&&Number(dailyClaims.rows[0].n)===0,nextLuckyDay,
    chainReady,chainClaimed:claimed.has('daily-chain:'+d.day),chainMissions,chainReward:config.chain.reward,
    weekendAvailable:config.weekend.enabled&&config.weekend.rewards.length>0&&(d.dow===0||d.dow===6)&&Number(weekClaims.rows[0].n)>=config.weekend.minimumWeeklyClaims&&!claimed.has('weekend:'+week),
    weekendClaimed:claimed.has('weekend:'+week),weeklyClaims:Number(weekClaims.rows[0].n),weekendRequired:config.weekend.minimumWeeklyClaims,weekendRewards:config.weekend.rewards,dailyBcRemaining,dailyBcCap:DAILY_BC_CAP,
    coinEarned:Number(earned.rows[0].n),
    streakMilestones,nextStreakMilestone,
    milestones:config.milestones.map(m=>({...m,unlocked:Number(earned.rows[0].n)>=m.threshold,claimed:claimed.has('milestone:'+m.id)})),
    vault:config.vault.filter(v=>v.active).map(v=>({...v,owned:claimed.has('vault:'+v.id)||(v.reward.type==='item'&&!!v.reward.itemId&&ownedVaultItems.has(v.reward.itemId))})),
    dropOdds:eligibleDropPool.map(r=>({...r,percent:100*(r.weight??1)/eligibleDropPool.reduce((n,x)=>n+(x.weight??1),0)})),
    boxOdds:eligibleBoxPool.map((x,i)=>({id:i,percent:100*x.weight/eligibleBoxPool.reduce((n,y)=>n+y.weight,0),rewards:x.rewards}))
  }
}
