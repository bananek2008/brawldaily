import 'server-only'
import { randomInt, randomUUID } from 'node:crypto'
import { pool } from '@/lib/db'
import { creditInTransaction, EconomyError, DAILY_BC_CAP } from '@/lib/server/engine'
import { ensureMarketSchema } from '@/lib/server/market'

let ready: Promise<void> | null = null
export async function ensureRewardsSchema() {
  if (!ready) ready = pool.query(`
    CREATE TABLE IF NOT EXISTS reward_wallets (
      user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
      brawl_keys integer NOT NULL DEFAULT 0 CHECK (brawl_keys >= 0),
      brawl_boxes integer NOT NULL DEFAULT 0 CHECK (brawl_boxes >= 0),
      box_fragments integer NOT NULL DEFAULT 0 CHECK (box_fragments >= 0),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE reward_wallets ADD COLUMN IF NOT EXISTS brawl_boxes integer NOT NULL DEFAULT 0 CHECK (brawl_boxes >= 0);
    CREATE TABLE IF NOT EXISTS reward_claims (
      id bigserial PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      claim_key text NOT NULL, source text NOT NULL, rewards jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id, claim_key)
    );
    CREATE INDEX IF NOT EXISTS reward_claims_user_created ON reward_claims(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS reward_inventory_items (
      user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      item_id text NOT NULL, grant_source text NOT NULL DEFAULT 'reward', granted_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY(user_id,item_id)
    );
    CREATE TABLE IF NOT EXISTS reward_item_art (
      item_id text PRIMARY KEY, emoji text NOT NULL DEFAULT '🎁', image_data_url text,
      display_name text, updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE reward_item_art ADD COLUMN IF NOT EXISTS display_name text;
  `).then(() => undefined).catch(e => { ready = null; throw e })
  return ready
}
export class RewardError extends Error { constructor(public code:string){super(code);this.name='RewardError'} }
export type Reward = {type:'bc'|'keys'|'fragments'|'box'|'item';amount:number;label:string;emoji:string;itemId?:string;rarity?:string;weight?:number}
export const dropPool: Reward[] = [
  {type:'bc',amount:6,label:'BrawlCoins',emoji:'🪙',rarity:'common',weight:24},
  {type:'bc',amount:10,label:'BrawlCoins',emoji:'🪙',rarity:'common',weight:20},
  {type:'bc',amount:15,label:'BrawlCoins',emoji:'🪙',rarity:'rare',weight:14},
  {type:'bc',amount:25,label:'BrawlCoins',emoji:'🪙',rarity:'epic',weight:7},
  {type:'keys',amount:1,label:'BrawlDaily Keys',emoji:'🔑',rarity:'rare',weight:8},
  {type:'keys',amount:2,label:'BrawlDaily Keys',emoji:'🔑',rarity:'epic',weight:3},
  {type:'fragments',amount:1,label:'Fragmenty BrawlDaily Box',emoji:'🧩',rarity:'common',weight:12},
  {type:'fragments',amount:2,label:'Fragmenty BrawlDaily Box',emoji:'🧩',rarity:'rare',weight:5},
  {type:'item',amount:1,itemId:'pin-bd-starlight',label:'Pin: Blask Starr',emoji:'🌟',rarity:'epic',weight:2},
  {type:'item',amount:1,itemId:'spray-bd-nebula',label:'Spray: Mgławica',emoji:'🌌',rarity:'mythic',weight:1},
  {type:'item',amount:1,itemId:'icon-bd-guardian',label:'Ikona: Strażnik',emoji:'🛡️',rarity:'epic',weight:2},
  {type:'item',amount:1,itemId:'bdx-pin-firefly',label:'Pin: Świetlik',emoji:'🪲',rarity:'rare',weight:3},
  {type:'item',amount:1,itemId:'bdx-pin-comet',label:'Pin: Kometa',emoji:'☄️',rarity:'epic',weight:2},
  {type:'item',amount:1,itemId:'bdx-pin-gem',label:'Pin: Kryształ',emoji:'💎',rarity:'mythic',weight:1},
  {type:'item',amount:1,itemId:'bdx-pin-ghost',label:'Pin: Widmo',emoji:'👻',rarity:'epic',weight:2},
  {type:'item',amount:1,itemId:'bdx-spray-neon',label:'Spray: Neonowy znak',emoji:'🟣',rarity:'rare',weight:3},
  {type:'item',amount:1,itemId:'bdx-spray-flame',label:'Spray: Płomień',emoji:'🔥',rarity:'epic',weight:2},
  {type:'item',amount:1,itemId:'bdx-icon-fox',label:'Ikona: Lis',emoji:'🦊',rarity:'rare',weight:3},
  {type:'item',amount:1,itemId:'bdx-icon-dragon',label:'Ikona: Smok',emoji:'🐉',rarity:'epic',weight:2},
  {type:'item',amount:1,itemId:'bdx-title-spark',label:'Tytuł: Iskra',emoji:'⚡',rarity:'rare',weight:2},
  {type:'item',amount:1,itemId:'bdx-theme-aurora',label:'Tło: Zorza',emoji:'🌈',rarity:'rare',weight:2}
]
export const boxPool: Reward[][] = [
  [{type:'bc',amount:25,label:'BrawlCoins',emoji:'🪙',rarity:'common'},{type:'fragments',amount:2,label:'Fragmenty BrawlDaily Box',emoji:'🧩',rarity:'rare'}],
  [{type:'bc',amount:18,label:'BrawlCoins',emoji:'🪙',rarity:'common'},{type:'keys',amount:1,label:'BrawlDaily Keys',emoji:'🔑',rarity:'rare'}],
  [{type:'bc',amount:35,label:'BrawlCoins',emoji:'🪙',rarity:'rare'},{type:'fragments',amount:3,label:'Fragmenty BrawlDaily Box',emoji:'🧩',rarity:'epic'}],
  [{type:'item',amount:1,itemId:'pin-bd-starlight',label:'Pin: Blask Starr',emoji:'🌟',rarity:'epic'},{type:'item',amount:1,itemId:'title-bd-dropmaster',label:'Tytuł: Mistrz Dropów',emoji:'🏅',rarity:'legendary'}],
  [{type:'item',amount:1,itemId:'spray-bd-nebula',label:'Spray: Mgławica',emoji:'🌌',rarity:'mythic'},{type:'item',amount:1,itemId:'theme-bd-cosmic',label:'Tło: Kosmiczny Błysk',emoji:'✨',rarity:'legendary'}],
  [{type:'item',amount:1,itemId:'icon-bd-guardian',label:'Ikona: Strażnik',emoji:'🛡️',rarity:'epic'},{type:'bc',amount:25,label:'BrawlCoins',emoji:'🪙'}],
  [{type:'item',amount:1,itemId:'bdx-pin-comet',label:'Pin: Kometa',emoji:'☄️',rarity:'epic'},{type:'item',amount:1,itemId:'bdx-spray-neon',label:'Spray: Neonowy znak',emoji:'🟣',rarity:'rare'}],
  [{type:'item',amount:1,itemId:'bdx-pin-gem',label:'Pin: Kryształ',emoji:'💎',rarity:'mythic'},{type:'item',amount:1,itemId:'bdx-icon-galaxy',label:'Ikona: Galaktyka',emoji:'🌌',rarity:'mythic'}],
  [{type:'item',amount:1,itemId:'bdx-spray-starfall',label:'Spray: Deszcz gwiazd',emoji:'🌠',rarity:'mythic'},{type:'item',amount:1,itemId:'bdx-title-starrborn',label:'Tytuł: Dziecko Starr',emoji:'🌟',rarity:'mythic'}],
  [{type:'item',amount:1,itemId:'bdx-icon-royal',label:'Ikona: Królewska',emoji:'💠',rarity:'legendary'},{type:'item',amount:1,itemId:'bdx-theme-golden',label:'Tło: Złota era',emoji:'✨',rarity:'legendary'}],
  [{type:'item',amount:1,itemId:'bdx-title-unstoppable',label:'Tytuł: Niepowstrzymany',emoji:'💪',rarity:'epic'},{type:'item',amount:1,itemId:'bdx-theme-deep-space',label:'Tło: Głęboki kosmos',emoji:'🪐',rarity:'epic'}],
  [{type:'item',amount:1,itemId:'bdx-pin-crown',label:'Pin: Korona Starr',emoji:'👑',rarity:'legendary'},{type:'item',amount:1,itemId:'bdx-theme-shadow',label:'Tło: Cień areny',emoji:'🌑',rarity:'limited'}]
]
export const pick = <T,>(a:T[]) => a[randomInt(a.length)]
export const pickWeighted = <T extends {weight?:number}>(a:T[]) => {const total=a.reduce((n,x)=>n+(x.weight??1),0);let n=randomInt(total);for(const x of a){n-=x.weight??1;if(n<0)return x}return a[a.length-1]}
export async function grantReward(client:any,userId:string,r:Reward,key:string):Promise<Reward> {
  if(r.type==='bc') {
    await creditInTransaction(client,{
      userId,amount:r.amount,reason:'BrawlDaily reward: '+r.label,sourceType:'reward',
      sourceId:key,idempotencyKey:key,capDaily:true,
    })
    return r
  } else if(r.type==='item') {
    if(!r.itemId) throw new RewardError('invalid_reward_item')
    await ensureMarketSchema()
    const item=await client.query('SELECT id FROM market_items WHERE id=$1 AND active=true',[r.itemId])
    if(!item.rowCount) throw new RewardError('reward_item_unavailable')
    const owned=await client.query('SELECT 1 FROM market_purchases WHERE user_id=$1 AND item_id=$2 UNION ALL SELECT 1 FROM reward_inventory_items WHERE user_id=$1 AND item_id=$2',[userId,r.itemId])
    if(owned.rowCount){
      await client.query('INSERT INTO reward_wallets(user_id,box_fragments) VALUES($1,1) ON CONFLICT(user_id) DO UPDATE SET box_fragments=reward_wallets.box_fragments+1,updated_at=now()',[userId])
      return {type:'fragments',amount:1,label:'Fragment za duplikat',emoji:'🧩'}
    }
    await client.query('INSERT INTO reward_inventory_items(user_id,item_id,grant_source) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[userId,r.itemId,key])
    return r
  } else {
    const col=r.type==='keys'?'brawl_keys':r.type==='box'?'brawl_boxes':'box_fragments'
    await client.query('INSERT INTO reward_wallets(user_id,'+col+') VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET '+col+'=reward_wallets.'+col+'+$2,updated_at=now()',[userId,r.amount])
    return r
  }
}

export async function rewardsState(userId:string) {
  await ensureRewardsSchema()
  const [day,wallet,claims,balance]=await Promise.all([
    pool.query("SELECT (now() AT TIME ZONE 'Europe/Warsaw')::date::text AS day"),
    pool.query('SELECT brawl_keys,brawl_boxes,box_fragments FROM reward_wallets WHERE user_id=$1',[userId]),
    pool.query('SELECT claim_key,source,rewards,created_at FROM reward_claims WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',[userId]),
    pool.query('SELECT COALESCE(sum(amount),0)::int AS balance FROM bc_ledger WHERE user_id=$1',[userId])
  ])
  const owned=new Set(claims.rows.map((x:any)=>x.claim_key)), today=day.rows[0].day
  return {day:today,balance:balance.rows[0].balance,wallet:wallet.rows[0]||{brawl_keys:0,brawl_boxes:0,box_fragments:0},canDailyDrop:!owned.has('daily-drop:'+today),canDailyBox:!owned.has('daily-box:'+today),claims:claims.rows,fragmentGoal:10}
}
export async function openReward(userId:string,kind:'drop'|'box'|'crafted_box',configuredBoxPool?:Array<{weight:number;rewards:Reward[]}>) {
  await ensureRewardsSchema()
  const c=await pool.connect()
  try {
    await c.query('BEGIN')
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+userId])
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+userId])
    const day=(await c.query("SELECT (now() AT TIME ZONE 'Europe/Warsaw')::date::text AS day")).rows[0].day
    let key=(kind==='drop'?'daily-drop:':'daily-box:')+day
    if(kind==='crafted_box'){
      const owned=await c.query('SELECT brawl_boxes FROM reward_wallets WHERE user_id=$1 FOR UPDATE',[userId])
      if(!owned.rows[0]||owned.rows[0].brawl_boxes<1){await c.query('ROLLBACK');return {error:'no_box'} as const}
      await c.query('UPDATE reward_wallets SET brawl_boxes=brawl_boxes-1,updated_at=now() WHERE user_id=$1',[userId])
      key='crafted-box:'+randomUUID()
    }
    const old=await c.query('SELECT 1 FROM reward_claims WHERE user_id=$1 AND claim_key=$2',[userId,key])
    if(old.rowCount){await c.query('ROLLBACK');return {error:'already_claimed'} as const}
    const earned=await c.query(`SELECT COALESCE(sum(amount),0)::int AS total FROM bc_ledger WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement','reward') AND (created_at AT TIME ZONE 'Europe/Warsaw')::date=(now() AT TIME ZONE 'Europe/Warsaw')::date`,[userId])
    const remaining=Math.max(0,DAILY_BC_CAP-Number(earned.rows[0].total))
    const poolForBox=configuredBoxPool?.length?configuredBoxPool:boxPool.map(rewards=>({weight:1,rewards}))
    const itemIds=Array.from(new Set(poolForBox.flatMap(x=>x.rewards.filter(r=>r.type==='item'&&r.itemId).map(r=>r.itemId!))))
    const ownedRows=itemIds.length?await c.query('SELECT item_id FROM market_purchases WHERE user_id=$1 AND item_id=ANY($2::text[]) UNION SELECT item_id FROM reward_inventory_items WHERE user_id=$1 AND item_id=ANY($2::text[])',[userId,itemIds]):{rows:[] as any[]}
    const ownedItems=new Set(ownedRows.rows.map((x:any)=>x.item_id))
    const eligibleDrop=dropPool.filter(r=>(r.type!=='bc'||r.amount<=remaining)&&(r.type!=='item'||!r.itemId||!ownedItems.has(r.itemId)))
    const eligibleBoxes=poolForBox.filter(x=>x.rewards.every(r=>r.type!=='item'||!r.itemId||!ownedItems.has(r.itemId))&&x.rewards.filter(r=>r.type==='bc').reduce((n,r)=>n+r.amount,0)<=remaining)
    const rewards=kind==='drop'?(eligibleDrop.length?[pickWeighted(eligibleDrop)]:[]):eligibleBoxes.length?pickWeighted(eligibleBoxes).rewards:[]
    if(!rewards.length){await c.query('ROLLBACK');return {error:'daily_cap'} as const}
    const actualRewards:Reward[]=[]
    for(let i=0;i<rewards.length;i++) actualRewards.push(await grantReward(c,userId,rewards[i],'reward:'+userId+':'+key+':'+i))
    await c.query('INSERT INTO reward_claims(user_id,claim_key,source,rewards) VALUES($1,$2,$3,$4)',[userId,key,kind,JSON.stringify(actualRewards)])
    await c.query('COMMIT')
    return {ok:true as const,rewards:actualRewards}
  } catch(e){await c.query('ROLLBACK').catch(()=>{});if(e instanceof EconomyError)return {error:e.message} as const;if(e instanceof RewardError)return {error:e.code} as const;throw e} finally{c.release()}
}
export async function exchangeFragments(userId:string,goal=10) {
  await ensureRewardsSchema()
  const c=await pool.connect()
  try {
    await c.query('BEGIN')
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['rewards:'+userId])
    const w=await c.query('SELECT box_fragments FROM reward_wallets WHERE user_id=$1 FOR UPDATE',[userId])
    if(!w.rows[0]||w.rows[0].box_fragments<goal){await c.query('ROLLBACK');return {error:'not_enough_fragments'} as const}
    await c.query('UPDATE reward_wallets SET box_fragments=box_fragments-$2,brawl_boxes=brawl_boxes+1,updated_at=now() WHERE user_id=$1',[userId,goal])
    const key='fragment-exchange:'+randomUUID()
    await c.query('INSERT INTO reward_claims(user_id,claim_key,source,rewards) VALUES($1,$2,$3,$4)',[userId,key,'fragment_exchange',JSON.stringify([{type:'box',amount:1,label:'BrawlDaily Box',emoji:'📦'}])])
    await c.query('COMMIT')
    return {ok:true as const,rewards:[{type:'box',amount:1,label:'BrawlDaily Box',emoji:'📦'}]}
  } catch(e){await c.query('ROLLBACK').catch(()=>{});throw e} finally{c.release()}
}
