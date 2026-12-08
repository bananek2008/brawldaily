import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { ensureMarketSchema, getEquippedBonus, getActiveBonusEvents } from '@/lib/server/market'

export const GET = withUser(async (user) => {
  await ensureMarketSchema()
  await pool.query("INSERT INTO activity(user_id,kind,day) VALUES($1,'market_visit',(now() AT TIME ZONE 'Europe/Warsaw')::date) ON CONFLICT DO NOTHING",[user.id])
  const [items, owned, balance, collections, bundles, daily, weekly, monthly, event, activeEvents] = await Promise.all([
    pool.query(`SELECT id,name,description,category,rarity,price,image_url,emoji,bonus_config,offer_type,starts_at,ends_at,featured
      FROM market_items WHERE active=true AND offer_type<>'reward_only' AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now())
      AND (offer_type<>'rotating' OR mod(extract(week from now())::int + (sort_order/10),2)=0)
      ORDER BY featured DESC,sort_order,name`),
    pool.query(`SELECT p.item_id FROM market_purchases p JOIN market_items i ON i.id=p.item_id WHERE p.user_id=$1 AND i.category=ANY(ARRAY['pin','spray','profile_icon','title','profile_theme'])`,[user.id]),
    pool.query('SELECT COALESCE(sum(amount),0)::int AS balance FROM bc_ledger WHERE user_id=$1',[user.id]),
    pool.query('SELECT c.id,c.name,c.description,c.item_ids,c.reward_bc,c.emoji,c.reward_item_id,i.name AS reward_item_name FROM market_collections c LEFT JOIN market_items i ON i.id=c.reward_item_id WHERE c.active=true ORDER BY c.name'),
    pool.query(`SELECT id,name,description,item_ids,price,emoji,ends_at FROM market_bundles
      WHERE active=true AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now()) ORDER BY name`),
    getEquippedBonus(user.id,'daily'),getEquippedBonus(user.id,'weekly'),getEquippedBonus(user.id,'monthly'),getEquippedBonus(user.id,'event'),getActiveBonusEvents(),
  ])
  const ownedIds=new Set(owned.rows.map(x=>x.item_id as string))
  const claimed=await pool.query('SELECT collection_id FROM market_collection_claims WHERE user_id=$1',[user.id])
  const claimedIds=new Set(claimed.rows.map(x=>x.collection_id as string))
  return json({
    balance:balance.rows[0].balance,
    items:items.rows.map(item=>({...item,owned:ownedIds.has(item.id)})),
    ownedCount:owned.rows.length,
    collections:collections.rows.map(x=>{const count=x.item_ids.filter((id:string)=>ownedIds.has(id)).length;return {...x,ownedCount:count,totalCount:x.item_ids.length,completion:Math.round(count/x.item_ids.length*100),claimed:claimedIds.has(x.id),rewardItemId:x.reward_item_id,rewardItemName:x.reward_item_name}}),
    bundles:bundles.rows.map(x=>({...x,ownedCount:x.item_ids.filter((id:string)=>ownedIds.has(id)).length,totalCount:x.item_ids.length,available:x.item_ids.every((id:string)=>!ownedIds.has(id))})),
    bonuses:{daily,weekly,monthly,event,cap:{daily:20,weekly:20,monthly:20,event:15}},
    activeEvents,
  })
})

export const POST = withUser(async (user,req) => {
  await ensureMarketSchema()
  const input=await body<{itemId?:unknown;bundleId?:unknown}>(req)
  const client=await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+user.id])
    if(typeof input.bundleId==='string'){
      const found=await client.query(`SELECT * FROM market_bundles WHERE id=$1 AND active=true
        AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now())
      FOR SHARE`,[input.bundleId])
      const bundle=found.rows[0]
      if(!bundle){await client.query('ROLLBACK');return json({error:'not_found'},404)}
      if(!Array.isArray(bundle.item_ids)||bundle.item_ids.length<2||new Set(bundle.item_ids).size!==bundle.item_ids.length){await client.query('ROLLBACK');return json({error:'not_available'},409)}
      const validItems=await client.query(`SELECT id FROM market_items WHERE id=ANY($1::text[]) AND active=true AND category=ANY(ARRAY['pin','spray','profile_icon','title','profile_theme']) FOR SHARE`,[bundle.item_ids])
      if(validItems.rowCount!==bundle.item_ids.length){await client.query('ROLLBACK');return json({error:'not_available'},409)}
      const prior=await client.query('SELECT 1 FROM market_bundle_purchases WHERE user_id=$1 AND bundle_id=$2',[user.id,bundle.id])
      if(prior.rowCount){await client.query('ROLLBACK');return json({error:'already_owned'},409)}
      const already=await client.query('SELECT item_id FROM market_purchases WHERE user_id=$1 AND item_id=ANY($2::text[])',[user.id,bundle.item_ids])
      if(already.rowCount){await client.query('ROLLBACK');return json({error:'bundle_contains_owned'},409)}
      const current=await client.query('SELECT COALESCE(sum(amount),0)::int AS balance FROM bc_ledger WHERE user_id=$1',[user.id])
      const balance=Number(current.rows[0].balance)
      if(balance<Number(bundle.price)){await client.query('ROLLBACK');return json({error:'insufficient_funds',balance,price:bundle.price},402)}
      await client.query('INSERT INTO market_bundle_purchases(user_id,bundle_id,price_paid) VALUES($1,$2,$3)',[user.id,bundle.id,bundle.price])
      await client.query('INSERT INTO market_purchases(user_id,item_id,price_paid) SELECT $1,id,price FROM market_items WHERE id=ANY($2::text[]) ON CONFLICT(user_id,item_id) DO NOTHING',[user.id,bundle.item_ids])
      const after=balance-Number(bundle.price)
      await client.query(`INSERT INTO bc_ledger(user_id,amount,reason,source_type,source_id,idempotency_key,balance_after,actor)
        VALUES($1,$2,$3,'market',$4,$5,$6,'system')`,[user.id,-Number(bundle.price),'BrawlDaily Market: '+bundle.name,bundle.id,'market-bundle:'+user.id+':'+bundle.id,after])
      await client.query('COMMIT')
      return json({ok:true,balance:after,bundleId:bundle.id,bundleName:bundle.name,price:bundle.price})
    }
    if(typeof input.itemId!=='string'||input.itemId.length<1||input.itemId.length>100){await client.query('ROLLBACK');return json({error:'invalid_item'},400)}
    const found=await client.query(`SELECT id,name,price FROM market_items WHERE id=$1 AND active=true AND offer_type<>'reward_only'
      AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now())
      AND (offer_type<>'rotating' OR mod(extract(week from now())::int + (sort_order/10),2)=0) FOR SHARE`,[input.itemId])
    const item=found.rows[0]
    if(!item){await client.query('ROLLBACK');return json({error:'not_found'},404)}
    const prior=await client.query('SELECT 1 FROM market_purchases WHERE user_id=$1 AND item_id=$2',[user.id,item.id])
    if(prior.rowCount){await client.query('ROLLBACK');return json({error:'already_owned'},409)}
    const current=await client.query('SELECT COALESCE(sum(amount),0)::int AS balance FROM bc_ledger WHERE user_id=$1',[user.id])
    const balance=Number(current.rows[0].balance)
    if(balance<Number(item.price)){await client.query('ROLLBACK');return json({error:'insufficient_funds',balance,price:item.price},402)}
    await client.query('INSERT INTO market_purchases(user_id,item_id,price_paid) VALUES($1,$2,$3)',[user.id,item.id,item.price])
    const after=balance-Number(item.price)
    await client.query(`INSERT INTO bc_ledger(user_id,amount,reason,source_type,source_id,idempotency_key,balance_after,actor)
      VALUES($1,$2,$3,'market',$4,$5,$6,'system')`,[user.id,-Number(item.price),'BrawlDaily Market: '+item.name,item.id,'market:'+user.id+':'+item.id,after])
    await client.query('COMMIT')
    return json({ok:true,balance:after,itemId:item.id,itemName:item.name,price:item.price})
  }catch(error){
    await client.query('ROLLBACK').catch(()=>{})
    console.error('[market] transaction failed',error)
    return json({error:'server'},500)
  }finally{client.release()}
})
