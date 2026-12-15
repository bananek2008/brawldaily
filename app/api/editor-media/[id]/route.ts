import { get } from '@vercel/blob'
import { pool } from '@/lib/db'
import { getAdmin } from '@/lib/server/session'

export async function GET(_: Request, context: {params: Promise<{id:string}>}) {
  const {id} = await context.params
  if (!/^[a-f0-9]{64}$/.test(id)) return new Response(null,{status:404})
  // The document API is public. Unpublished uploads are visible only to an editor.
  try {
    const published = await pool.query(`SELECT 1 FROM site_builder_documents WHERE jsonb_path_exists(document,'$.elements.*.image ? (@ == $src)',jsonb_build_object('src',$1::text)) OR jsonb_path_exists(document,'$.elements.*.created.image ? (@ == $src)',jsonb_build_object('src',$1::text)) LIMIT 1`,[`/api/editor-media/${id}`])
    if (!published.rowCount && !await getAdmin()) return new Response(null,{status:404})
    const media = await get(`editor/${id}`,{access:'private'})
    if (!media || media.statusCode !== 200) return new Response(null,{status:404})
    return new Response(media.stream,{headers:{'Content-Type':media.blob.contentType,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}})
  } catch { return new Response(null,{status:503}) }
}
