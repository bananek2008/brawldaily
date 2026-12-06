import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { credit } from '@/lib/server/engine'
import { MISSIONS } from '@/lib/missions'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'

async function admin() {
  const u = await getUser()
  return u && isAdminEmail(u.email) ? u : null
}

export async function GET() {
  const u = await admin()
  if (!u) return json({ error: 'forbidden' }, 403)
  const q = (s: string) => pool.query(s).then((r) => r.rows)
  const [counts, reports, config, log] = await Promise.all([
    q(`SELECT (SELECT count(*) FROM "user")::int AS users, (SELECT count(*) FROM linked_accounts)::int AS linked,
              (SELECT count(*) FROM mission_claims)::int AS claims, (SELECT COALESCE(sum(amount),0) FROM bc_ledger WHERE amount>0)::int AS issued,
              (SELECT count(*) FROM reports WHERE status='open')::int AS open_reports`),
    q(`SELECT id, reporter, target_type, target_id, reason, status, resolution, created_at FROM reports ORDER BY (status='open') DESC, id DESC LIMIT 50`),
    q(`SELECT mission_id, active, bc_override FROM mission_config`),
    q(`SELECT actor, action, meta, created_at FROM audit_log ORDER BY id DESC LIMIT 50`),
  ])
  return json({ counts: counts[0], reports, config, log })
}

export async function POST(req: Request) {
  const u = await admin()
  if (!u) return json({ error: 'forbidden' }, 403)
  const b = await body<Record<string, any>>(req)
  switch (b.action) {
    case 'mission_config': {
      if (!MISSIONS.some((m) => m.id === b.missionId)) return json({ error: 'invalid' }, 400)
      const bc = b.bc === null || b.bc === '' || b.bc === undefined ? null : Number(b.bc)
      if (bc !== null && (!Number.isInteger(bc) || bc < 0 || bc > 5000)) return json({ error: 'invalid' }, 400)
      await pool.query(
        `INSERT INTO mission_config (mission_id, active, bc_override) VALUES ($1,$2,$3)
         ON CONFLICT (mission_id) DO UPDATE SET active=$2, bc_override=$3, updated_at=now()`,
        [b.missionId, b.active !== false, bc],
      )
      await audit(u.email, 'mission_config', { missionId: b.missionId, active: b.active, bc })
      return json({ ok: true })
    }
    case 'resolve_report': {
      const status = b.status === 'dismissed' ? 'dismissed' : 'actioned'
      await pool.query(`UPDATE reports SET status=$2, resolution=$3 WHERE id=$1`, [b.id, status, String(b.resolution ?? '').slice(0, 500)])
      await audit(u.email, 'resolve_report', { id: b.id, status })
      return json({ ok: true })
    }
    case 'adjust_bc': {
      const amount = Number(b.amount)
      const reason = String(b.reason ?? '').trim()
      if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 5000 || reason.length < 5) return json({ error: 'invalid' }, 400)
      const t = await pool.query('SELECT user_id FROM profiles WHERE username=$1', [String(b.username ?? '').toLowerCase()])
      if (!t.rows[0]) return json({ error: 'not_found' }, 404)
      // admin corrections are ledger entries of type "admin": they never count toward rankings or earned stats
      const res = await credit({ userId: t.rows[0].user_id, amount, reason: `Korekta administratora: ${reason}`, sourceType: 'admin', sourceId: u.email, idempotencyKey: `admin:${crypto.randomUUID()}`, actor: u.email })
      await audit(u.email, 'adjust_bc', { username: b.username, amount, reason })
      return json({ ok: true, balance: res.balance })
    }
    default:
      return json({ error: 'invalid' }, 400)
  }
}
