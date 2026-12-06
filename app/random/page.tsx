import { redirect } from 'next/navigation'
import { MISSIONS } from '@/lib/missions'

export const dynamic = 'force-dynamic'

export default function Page() {
  const m = MISSIONS[Math.floor(Math.random() * MISSIONS.length)]
  redirect(`/missions/${m.id}`)
}
