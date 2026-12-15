import { randomBytes } from 'node:crypto'
import { put } from '@vercel/blob'
import { getAdmin, rateLimit } from '@/lib/server/session'

const limit = 2621440
function detect(bytes: Buffer) {
  if (bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) return 'image/png'
  if (bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))) return 'image/jpeg'
  if (['GIF87a','GIF89a'].includes(bytes.toString('ascii',0,6))) return 'image/gif'
  if (bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') return 'image/webp'
  return null
}
export async function POST(request: Request) {
  // A custom header requires a successful CORS preflight for cross-origin clients.
  if (request.headers.get('x-editor-upload') !== '1' || request.headers.get('sec-fetch-site') === 'cross-site') return new Response(null,{status:403})
  const admin = await getAdmin()
  if (!admin) return new Response(null,{status:403})
  if (!rateLimit(`editor-media:${admin.id}`,30,60000)) return new Response(null,{status:429})
  const length = Number(request.headers.get('content-length'))
  if (!Number.isSafeInteger(length) || length <= 0 || length > limit) return new Response(null,{status:413})
  const reader = request.body?.getReader()
  if (!reader) return new Response(null,{status:400})
  const parts: Uint8Array[] = []; let size = 0
  for (;;) {
    const {done,value} = await reader.read(); if (done) break
    size += value.byteLength
    if (size > length) { await reader.cancel(); return new Response(null,{status:413}) }
    parts.push(value)
  }
  const buffer = Buffer.concat(parts), type = detect(buffer)
  if (size !== length || !type || type !== request.headers.get('content-type')) return new Response(null,{status:415})
  const id = randomBytes(32).toString('hex')
  try {
    await put(`editor/${id}`,buffer,{access:'private',contentType:type,allowOverwrite:false})
    return Response.json({image:`/api/editor-media/${id}`},{status:201})
  } catch { return new Response(null,{status:503}) }
}
