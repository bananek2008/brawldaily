import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { ensureSeasonsSchema } from '@/lib/server/seasons'
import { rateLimit } from '@/lib/server/session'
export const POST=withUser(async user=>{
 await ensureSeasonsSchema()
 if(!rateLimit(`season-premium:${user.id}`,5,60000)) return json({error:'rate_limited'},429)
 const c=await pool.connect()
 try{
  await c.query('BEGIN'); await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`bc:${user.id}`])
  const s=await c.query(`SELECT id,premium_price FROM season_definitions WHERE published=true AND paused=false AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 1 FOR SHARE`)
  if(!s.rows[0]){await c.query('ROLLBACK');return json({error:'no_season'},404)}
  const id=s.rows[0].id,price=Number(s.rows[0].premium_price)
  const ins=await c.query('INSERT INTO season_premium_purchases(user_id,season_id,price_paid) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING 1',[user.id,id,price])
  if(!ins.rowCount){await c.query('ROLLBACK');return json({error:'already_premium'},409)}
  const bal=await c.query('SELECT COALESCE(sum(amount),0)::int b FROM bc_ledger WHERE user_id=$1',[user.id])
  if(Number(bal.rows[0].b)<price){await c.query('ROLLBACK');return json({error:'insufficient_bc',balance:Number(bal.rows[0].b),price},409)}
  const key=`season-premium:${user.id}:${id}`
  await c.query(`INSERT INTO bc_ledger(user_id,amount,reason,source_type,source_id,idempotency_key,balance_after,actor) VALUES($1,$2,$3,'market',$4,$5,$6,'system')`,[user.id,-price,'BrawlDaily Seasons Premium',id,key,Number(bal.rows[0].b)-price])
  await c.query('COMMIT'); return json({ok:true,price,balance:Number(bal.rows[0].b)-price})
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
})
