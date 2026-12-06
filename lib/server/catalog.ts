import 'server-only'
import { bsFetch } from '@/lib/brawlstars'

export type Brawler = { id: number; name: string; starPowers: { id: number; name: string }[]; gadgets: { id: number; name: string }[]; gears?: { id: number; name: string }[] }
export type RotationEvent = { startTime: string; endTime: string; event: { id: number; mode: string; map: string } }

export async function getBrawlers() {
  const r = await bsFetch<{ items: Brawler[] }>('/brawlers', 3600)
  return r.ok ? [...r.data.items].sort((a, b) => a.name.localeCompare(b.name)) : null
}

export async function getRotation() {
  const r = await bsFetch<RotationEvent[]>('/events/rotation', 300)
  return r.ok ? r.data : null
}

export function parseApiTime(t: string) {
  return new Date(t.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})\.\d+Z$/, '$1-$2-$3T$4:$5:$6Z'))
}

export const pretty = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
