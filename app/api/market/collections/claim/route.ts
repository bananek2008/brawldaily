import { pool } from '@/lib/db'
import { json, body, withUser } from '@/lib/server/api'
import { ensureMarketSchema } from '@/lib/server/market'
import { credit, EconomyError } from '@/lib/server/engine'

export const POST = withUser(async (user, req) => {
  await ensureMarketSchema()
  const input = await body<{ collectionId?: unknown }>(req)
  if (typeof input.collectionId !== 'string' || input.collectionId.length > 100) return json({error:'invalid'},400)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bc:'+user.id])
    const found = await client.query('SELECT * FROM market_collections WHERE id=$1 AND active=true FOR SHARE',[input.collectionId])
    const collection=found.rows[0]
    if(!collection){await client.query('ROLLBACK');return json({error:'not_found'},404)}
    const owned=await client.query('SELECT count(*)::int AS c FROM market_purchases WHERE user_id=$1 AND item_id=ANY($2::text[])',[user.id,collection.item_ids])
    if(Number(owned.rows[0].c)!==collection.item_ids.length){await client.query('ROLLBACK');return json({error:'incomplete'},409)}
    const claimed=await client.query('INSERT INTO market_collection_claims(user_id,collection_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING 1',[user.id,collection.id])
    if(!claimed.rowCount){await client.query('ROLLBACK');return json({error:'already_claimed'},409)}
    if(collection.reward_item_id){
      await client.query(`INSERT INTO market_purchases(user_id,item_id,price_paid,grant_type)
        SELECT $1,id,price,'collection_reward' FROM market_items WHERE id=$2
        ON CONFLICT(user_id,item_id) DO NOTHING`,[user.id,collection.reward_item_id])
    }
    await client.query('COMMIT')
    try {
      const reward=Number(collection.reward_bc)
      if(reward>0) await credit({userId:user.id,amount:reward,reason:'Ukończenie kolekcji: '+collection.name,sourceType:'achievement',sourceId:'collection:'+collection.id,idempotencyKey:'market-collection:'+user.id+':'+collection.id,capDaily:true})
      const balance=await pool.query('SELECT COALESCE(sum(amount),0)::int AS b FROM bc_ledger WHERE user_id=$1',[user.id])
      return json({ok:true,rewardBc:reward,balance:balance.rows[0].b})
    } catch(error) {
      await pool.query('DELETE FROM market_collection_claims WHERE user_id=$1 AND collection_id=$2',[user.id,collection.id])
      if(collection.reward_item_id) await pool.query("DELETE FROM market_purchases WHERE user_id=$1 AND item_id=$2 AND grant_type='collection_reward'",[user.id,collection.reward_item_id])
      if(error instanceof EconomyError)return json({error:error.message},429)
      throw error
    }
  } catch(error) {
    await client.query('ROLLBACK').catch(()=>{})
    console.error('[market] collection reward failed',error)
    return json({error:'server'},500)
  } finally { client.release() }
})
