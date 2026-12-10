import { pool } from '@/lib/db'
import { json } from '@/lib/server/api'
import { getUser, isTesterUser } from '@/lib/server/session'

export const dynamic = 'force-dynamic'
let ready: Promise<void> | null = null
async function ensureSchema() {
  if (!ready) ready = pool.query(`
    CREATE TABLE IF NOT EXISTS tester_screen_lock (
      id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      enabled boolean NOT NULL DEFAULT false,
      image_data_url text,
      heading text NOT NULL DEFAULT 'We will be back soon',
      message text NOT NULL DEFAULT 'The application is currently being updated.',
      ends_at timestamptz NOT NULL DEFAULT now() + interval '1 day',
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `).then(() => undefined).catch((error) => { ready = null; throw error })
  return ready
}
export async function GET() {
  const user = await getUser()
  if (!user) return json({enabled:false})
  const tester = await isTesterUser(user.id)
  if (!tester.tester) return json({enabled:false})
  await ensureSchema()
  const r = await pool.query('SELECT enabled,image_data_url,heading,message,ends_at FROM tester_screen_lock WHERE id=1')
  const config = r.rows[0]
  return json(config ? {enabled:config.enabled,imageDataUrl:config.image_data_url,heading:config.heading,message:config.message,endsAt:config.ends_at} : {enabled:false})
}
