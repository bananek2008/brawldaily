import { notFound } from 'next/navigation'
import { Unavailable } from '@/components/ui-bits'
import { MODULES } from '@/lib/modules'

export function generateStaticParams() {
  return Object.keys(MODULES).map((module) => ({ module }))
}

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  return { title: MODULES[(await params).module]?.title }
}

export default async function Page({ params }: { params: Promise<{ module: string }> }) {
  const def = MODULES[(await params).module]
  if (!def) notFound()
  return <Unavailable {...def} />
}
