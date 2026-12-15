import 'server-only'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'

export type SessionUser = { id: string; name: string; email: string; emailVerified: boolean; image?: string | null }

const RELEASE_AT = Date.parse('2027-01-01T00:00:00+01:00')
let testerSchema: Promise<void> | null = null

export function isPrelaunch() { return Date.now() < RELEASE_AT }

export async function ensureTesterSchema() {
  if (!testerSchema) testerSchema = pool.query(`
    CREATE TABLE IF NOT EXISTS tester_accounts (
      user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
      email text NOT NULL UNIQUE,
      created_at timestamptz NOT NULL DEFAULT now(),
      must_change_password boolean NOT NULL DEFAULT true
    );
    CREATE INDEX IF NOT EXISTS tester_accounts_email_lower ON tester_accounts (lower(email));
  `).then(() => undefined).catch((error) => { testerSchema = null; throw error })
  return testerSchema
}

export async function isTesterUser(userId: string) {
  await ensureTesterSchema()
  const r = await pool.query('SELECT must_change_password FROM tester_accounts WHERE user_id=$1', [userId])
  return r.rows[0] ? { tester: true, mustChangePassword: Boolean(r.rows[0].must_change_password) } : { tester: false, mustChangePassword: false }
}

export function isAdminEmail(email: string) {
  const list = `${process.env.ADMIN_EMAILS ?? ''},bartoszekyt79@gmail.com`
    .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  return list.includes(email.toLowerCase())
}

export async function getUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers(), query: { disableCookieCache: true } })
  const user = (session?.user as SessionUser | undefined) ?? null
  if (!user || !isPrelaunch() || isAdminEmail(user.email)) return user
  const tester = await isTesterUser(user.id)
  return tester.tester ? user : null
}

export async function getAdmin() {
  const user = await getUser()
  return user && isAdminEmail(user.email) ? user : null
}

function slugify(s: string) {
  return (s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/gi, 'l').toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20) || 'gracz')
}

export type Profile = {
  user_id: string; username: string; display_name: string; bio: string; favorite_brawler: string | null
  vis_profile: string; vis_bc: string; vis_stats: string; vis_achievements: string; username_changed_at: string | null
}

export async function ensureProfile(user: SessionUser): Promise<Profile> {
  const existing = await pool.query('SELECT * FROM profiles WHERE user_id = $1', [user.id])
  if (existing.rows[0]) return existing.rows[0]
  const base = slugify(user.name || user.email.split('@')[0])
  for (let i = 0; i < 6; i++) {
    const username = i === 0 ? base : `${base.slice(0, 15)}_${Math.floor(1000 + Math.random() * 9000)}`
    const r = await pool.query(`INSERT INTO profiles (user_id, username, display_name) VALUES ($1,$2,$3)
      ON CONFLICT DO NOTHING RETURNING *`, [user.id, username, user.name || username])
    if (r.rows[0]) return r.rows[0]
    const again = await pool.query('SELECT * FROM profiles WHERE user_id = $1', [user.id])
    if (again.rows[0]) return again.rows[0]
  }
  throw new Error('profile_create_failed')
}

export async function audit(actor: string, action: string, meta: Record<string, unknown> = {}) {
  await pool.query('INSERT INTO audit_log (actor, action, meta) VALUES ($1,$2,$3)', [actor, action, JSON.stringify(meta)])
}

export async function recordActivity(userId: string, kind: string) {
  await pool.query(`INSERT INTO activity (user_id, kind, day) VALUES ($1,$2,(now() AT TIME ZONE 'Europe/Warsaw')::date)
    ON CONFLICT DO NOTHING`, [userId, kind])
}

const hits = new Map<string, number[]>()
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now()
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  if (arr.length >= max) { hits.set(key, arr); return false }
  arr.push(now); hits.set(key, arr); return true
}
