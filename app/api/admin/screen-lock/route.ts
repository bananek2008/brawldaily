import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'

export const dynamic = 'force-dynamic'
let ready: Promise<void> | null = null
async function ensureSchema() {
  if (!ready) ready = pool.query(`
    CREATE TABLE IF NOT EXISTS tester_screen_lock (
      id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      enabled boolean NOT NULL DEFAULT false,
      image_data_url text,
      heading text NOT NULL DEFAULT 'Wrócimy wkrótce',
      message text NOT NULL DEFAULT 'Aplikacja jest obecnie aktualizowana.',
      ends_at timestamptz NOT NULL DEFAULT now() + interval '1 day',
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `).then(() => undefined).catch((error) => { ready = null; throw error })
  return ready
}
async function admin() {
  const user = await getUser()
  return user && isAdminEmail(user.email) ? user : null
}
export async function GET() {
  const user = await admin()
  if (!user) return json({ error: 'forbidden' }, 403)
  await ensureSchema()
  await pool.query("UPDATE tester_screen_lock SET heading='Wrócimy wkrótce' WHERE heading='We will be back soon'")
  await pool.query("UPDATE tester_screen_lock SET message='Aplikacja jest obecnie aktualizowana.' WHERE message='The application is currently being updated.'")
  const r = await pool.query('SELECT enabled,image_data_url,heading,message,ends_at,updated_at FROM tester_screen_lock WHERE id=1')
  return json({ config: r.rows[0] ?? { enabled:false,image_data_url:null,heading:'Wrócimy wkrótce',message:'Aplikacja jest obecnie aktualizowana.',ends_at:new Date(Date.now()+86400000).toISOString() } })
}
export async function POST(req: Request) {
  const user = await admin()
  if (!user) return json({ error: 'forbidden' }, 403)
  const b = await body<{enabled?:boolean;imageDataUrl?:string|null;heading?:string;message?:string;endsAt?:string}>(req)
  const heading = String(b.heading ?? '').trim()
  const message = String(b.message ?? '').trim()
  const image = b.imageDataUrl ?? null
  const endsAt = new Date(String(b.endsAt ?? ''))
  if (typeof b.enabled !== 'boolean' || heading.length > 140 || message.length > 1200 || !heading || !message || !Number.isFinite(endsAt.getTime())) return json({error:'invalid'},400)
  if (image !== null && (typeof image !== 'string' || !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(image) || image.length > 2_500_000)) return json({error:'invalid_image'},400)
  await ensureSchema()
  await pool.query(`INSERT INTO tester_screen_lock(id,enabled,image_data_url,heading,message,ends_at)
    VALUES(1,$1,$2,$3,$4,$5)
    ON CONFLICT(id) DO UPDATE SET enabled=EXCLUDED.enabled,image_data_url=EXCLUDED.image_data_url,
      heading=EXCLUDED.heading,message=EXCLUDED.message,ends_at=EXCLUDED.ends_at,updated_at=now()`,
    [b.enabled,image,heading,message,endsAt.toISOString()])
  await audit(user.email,'tester_screen_lock_update',{enabled:b.enabled,endsAt:endsAt.toISOString(),hasImage:Boolean(image)})
  return json({ok:true})
}
