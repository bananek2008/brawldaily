import { pool } from '@/lib/db'
import { body, json } from '@/lib/server/api'
import { audit, getUser, isAdminEmail } from '@/lib/server/session'

export const dynamic = 'force-dynamic'
let ready: Promise<void> | null = null
async function ensureSchema() {
  if (!ready) ready = pool.query(`CREATE TABLE IF NOT EXISTS site_builder_documents (
    path text PRIMARY KEY,
    document jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`).then(() => undefined)
  await ready
}
const VALID_PATH = /^\/(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)?$/
const SAFE_STYLE = new Set([
  'color','backgroundColor','fontSize','fontStyle','textAlign','textDecoration','textTransform',
  'fontFamily','fontWeight','textShadow','width','height','maxWidth','maxHeight','minWidth','minHeight',
  'borderRadius','border','borderColor','borderWidth','borderStyle','padding','margin','opacity',
  'objectFit','objectPosition','backgroundSize','backgroundRepeat','letterSpacing','lineHeight',
  'boxShadow','transform','translate','rotate','scale','overflow','display','zIndex','position',
  'top','right','bottom','left','cursor','boxSizing','backgroundColor'
])
function cleanDocument(value: any) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries((value as any).elements || {}) as [string, any][]
  if (entries.length > 500) return null
  const elements: Record<string, any> = {}
  for (const [id, raw] of entries) {
    if (!/^(?:dom:[0-9.]+|home\.[a-zA-Z0-9_.-]+|menu\.[a-zA-Z0-9_.:/-]+|builder:[a-zA-Z0-9-]+)$/.test(id)) continue
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue
    const data: any = raw as any
    const style: Record<string,string> = {}
    if (data.style && typeof data.style === 'object') for (const [key, val] of Object.entries(data.style)) {
      if (SAFE_STYLE.has(key) && typeof val === 'string' && val.length <= 160 && !/[<>;]/.test(val)) style[key] = val
    }
    const item: any = { style, hidden: data.hidden === true, deleted: data.deleted === true }
    if (['open','close','toggle'].includes(data.action) && typeof data.targetId === 'string' && /^(?:dom:[0-9.]+|home\.[a-zA-Z0-9_.-]+|menu\.[a-zA-Z0-9_.:/-]+|builder:[a-zA-Z0-9-]+)$/.test(data.targetId)) {
      item.action = data.action
      item.targetId = data.targetId
    }
    if (['fade','slide-up','zoom','none'].includes(data.openAnimation)) item.openAnimation = data.openAnimation
    if (['press','pulse','none'].includes(data.clickAnimation)) item.clickAnimation = data.clickAnimation
    if (typeof data.text === 'string') item.text = data.text.slice(0, 10000)
    if (data.countdown === true || data.countdown === false) item.countdown = data.countdown
    if (typeof data.countdownEnd === 'string' && Number.isFinite(Date.parse(data.countdownEnd))) item.countdownEnd = new Date(data.countdownEnd).toISOString()
    if (typeof data.image === 'string' && /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(data.image) && data.image.length <= 3700000) item.image = data.image
    if (typeof data.href === 'string' && (data.href.startsWith('/') || /^https:\/\//.test(data.href))) item.href = data.href.slice(0, 500)
    if (data.created && typeof data.created === 'object' && ['text','image','button','panel','shape'].includes(data.created.type)) {
      item.created = {
        type: data.created.type,
        text: typeof data.created.text === 'string' ? data.created.text.slice(0, 10000) : '',
        image: typeof data.created.image === 'string' && /^data:image\/(?:png|jpeg|webp|gif);base64,/.test(data.created.image) && data.created.image.length <= 3700000 ? data.created.image : null,
        href: typeof data.created.href === 'string' && (data.created.href.startsWith('/') || /^https:\/\//.test(data.created.href)) ? data.created.href.slice(0,500) : '',
        parentId: typeof data.created.parentId === 'string' && /^(?:dom:[0-9.]+|home\.[a-zA-Z0-9_.-]+|menu\.[a-zA-Z0-9_.:/-]+|builder:[a-zA-Z0-9-]+)$/.test(data.created.parentId) ? data.created.parentId : undefined,
        x: Number.isFinite(data.created.x) ? Math.max(-10000, Math.min(10000, data.created.x)) : 24,
        y: Number.isFinite(data.created.y) ? Math.max(-10000, Math.min(10000, data.created.y)) : 24,
        width: Number.isFinite(data.created.width) ? Math.max(24, Math.min(2400, data.created.width)) : 220,
        height: Number.isFinite(data.created.height) ? Math.max(24, Math.min(2400, data.created.height)) : 72
      }
    }
    elements[id] = item
  }
  return { elements }
}
export async function GET(req: Request) {
  const path = new URL(req.url).searchParams.get('path') || '/'
  if (!VALID_PATH.test(path)) return json({ error: 'invalid_path' }, 400)
  await ensureSchema()
  const result = await pool.query('SELECT document, updated_at FROM site_builder_documents WHERE path=$1', [path])
  return json({ document: result.rows[0]?.document || { elements: {} }, updatedAt: result.rows[0]?.updated_at || null })
}
export async function POST(req: Request) {
  const user = await getUser()
  if (!user || !isAdminEmail(user.email)) return json({ error: 'forbidden' }, 403)
  const input = await body<{ path?: string; document?: unknown }>(req)
  if (!input.path || !VALID_PATH.test(input.path)) return json({ error: 'invalid_path' }, 400)
  const document = cleanDocument(input.document)
  if (!document) return json({ error: 'invalid_document' }, 400)
  const serialized = JSON.stringify(document)
  if (serialized.length > 4_000_000) return json({ error: 'document_too_large' }, 413)
  await ensureSchema()
  await pool.query(`INSERT INTO site_builder_documents(path,document) VALUES($1,$2::jsonb)
    ON CONFLICT(path) DO UPDATE SET document=EXCLUDED.document,updated_at=now()`, [input.path, serialized])
  await audit(user.email, 'site_builder_save', { path: input.path, elements: Object.keys(document.elements).length })
  return json({ ok: true, count: Object.keys(document.elements).length })
}
