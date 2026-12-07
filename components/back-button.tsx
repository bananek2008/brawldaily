'use client'

import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

export function BackButton() {
  const router = useRouter()
  return <button type="button" onClick={() => router.back()} className="bd-back-button mb-4 inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-extrabold" aria-label="Wróć do poprzedniej strony"><ArrowLeft className="size-4" aria-hidden /> Wróć</button>
}
