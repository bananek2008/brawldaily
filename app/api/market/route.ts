import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { ensureMarketSchema, getEquippedBonus } from '@/lib/server/market'

export const GET = withUser(async (user) => {
  await ensureMarketSchema()
  const [items, owned, balance, collections, bundles, dailyBonus, weeklyBonus, monthlyBonus, eventBonus] = await Promise.all([
    pool.query(
      `SELECT id, name, description, category, rarity, price, image_url, emoji, bonus_config, offer_type, starts_at, ends_at, featured
       FROM market_items WHERE active=true ORDER BY sort_order, name`,
    ),
    pool.query('SELECT item_id FROM market_purchases WHERE user_id=$1', [user.id]),
    pool.query('SELECT COALESCE(sum(amount),0)::int AS balance FROM bc_ledger WHERE user_id=$1', [user.id]),
  ])
  const ownedIds = new Set(owned.rows.map((row) => row.item_id as string))
  return json({
    balance: balance.rows[0].balance,
    items: items.rows.map((item) => ({ ...item, owned: ownedIds.has(item.id) })),
    ownedCount: owned.rows.length,
  })
})

export const POST = withUser(async (user, req) => {
  await ensureMarketSchema()
  const input = await body<{ itemId?: unknown }>(req)
  if (typeof input.itemId !== 'string' || input.itemId.length < 1 || input.itemId.length > 100) {
    return json({ error: 'invalid_item' }, 400)
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Serialize all wallet mutations for this account, using the same lock as the BC engine.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`bc:${user.id}`])

    const item = await client.query(
      'SELECT id, name, price FROM market_items WHERE id=$1 AND active=true FOR SHARE',
      [input.itemId],
    )
    if (!item.rows[0]) {
      await client.query('ROLLBACK')
      return json({ error: 'not_found' }, 404)
    }

    const selected = item.rows[0]
    const existing = await client.query(
      'SELECT id FROM market_purchases WHERE user_id=$1 AND item_id=$2',
      [user.id, selected.id],
    )
    if (existing.rowCount) {
      await client.query('ROLLBACK')
      return json({ error: 'already_owned' }, 409)
    }

    const current = await client.query(
      'SELECT COALESCE(sum(amount),0)::int AS balance FROM bc_ledger WHERE user_id=$1',
      [user.id],
    )
    const balance = current.rows[0].balance as number
    if (balance < selected.price) {
      await client.query('ROLLBACK')
      return json({ error: 'insufficient_funds', balance, price: selected.price }, 402)
    }

    const purchase = await client.query(
      'INSERT INTO market_purchases (user_id, item_id, price_paid) VALUES ($1,$2,$3) ON CONFLICT (user_id,item_id) DO NOTHING RETURNING id',
      [user.id, selected.id, selected.price],
    )
    if (!purchase.rowCount) {
      await client.query('ROLLBACK')
      return json({ error: 'already_owned' }, 409)
    }

    const after = balance - (selected.price as number)
    await client.query(
      `INSERT INTO bc_ledger (user_id, amount, reason, source_type, source_id, idempotency_key, balance_after, actor)
       VALUES ($1,$2,$3,'market',$4,$5,$6,'system')`,
      [user.id, -(selected.price as number), `BrawlDaily Market: ${selected.name}`, selected.id, `market:${user.id}:${selected.id}`, after],
    )

    await client.query('COMMIT')
    return json({ ok: true, balance: after, itemId: selected.id, itemName: selected.name, price: selected.price })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[market] purchase failed', error)
    return json({ error: 'server' }, 500)
  } finally {
    client.release()
  }
})
