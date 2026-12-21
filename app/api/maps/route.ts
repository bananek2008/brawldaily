import { json } from '@/lib/server/api'
import { getRotation, pretty } from '@/lib/server/catalog'

export const dynamic = 'force-dynamic'

export async function GET() {
  const rotation = await getRotation()
  if (!rotation) return json({ error: 'rotation_unavailable' }, 503)

  return json({
    events: rotation.map((entry) => ({
      id: String(entry.event.id) + ':' + entry.startTime,
      map: entry.event.map,
      mode: pretty(entry.event.mode),
      startTime: entry.startTime,
      endTime: entry.endTime,
    })),
  })
}
