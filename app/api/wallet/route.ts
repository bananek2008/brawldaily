import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { DAILY_BC_CAP } from '@/lib/server/engine'

export const GET = withUser(async (user, req) => {
  const offset = Math.max(0, Number(new URL(req.url).searchParams.get('offset') ?? 0) || 0)
  const [bal, rows, totals, today] = await Promise.all([
    pool.query('SELECT COALESCE(sum(amount),0)::int AS b FROM bc_ledger WHERE user_id=$1', [user.id]),
    pool.query(
      `SELECT id, amount, reason, source_type, balance_after, actor, created_at FROM bc_ledger WHERE user_id=$1 ORDER BY id DESC LIMIT 25 OFFSET $2`,
      [user.id, offset],
    ),
    pool.query(`SELECT count(*)::int AS n, COALESCE(sum(amount) FILTER (WHERE amount>0),0)::int AS earned FROM bc_ledger WHERE user_id=$1`, [user.id]),
    pool.query(
      `SELECT COALESCE(sum(amount),0)::int AS s FROM bc_ledger WHERE user_id=$1 AND amount>0 AND source_type IN ('mission','achievement') AND (created_at AT TIME ZONE 'Europe/Warsaw')::date = (now() AT TIME ZONE 'Europe/Warsaw')::date`,
      [user.id],
    ),
  ])
  return json({ balance: bal.rows[0].b, entries: rows.rows, total: totals.rows[0].n, earned: totals.rows[0].earned, todayEarned: today.rows[0].s, dailyCap: DAILY_BC_CAP })
})
