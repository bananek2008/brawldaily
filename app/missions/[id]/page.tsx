import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DifficultyBadge, PageHeader } from '@/components/ui-bits'
import { MissionPanel } from '@/components/mission-panel'
import { CATEGORY_LABEL, MISSIONS, getMission } from '@/lib/missions'

export function generateStaticParams() {
  return MISSIONS.map((m) => ({ id: m.id }))
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const m = getMission((await params).id)
  return { title: m?.title ?? 'Misja' }
}

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const m = getMission((await params).id)
  if (!m) notFound()
  return (
    <>
      <PageHeader title={m.title} lead={m.description}>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <DifficultyBadge difficulty={m.difficulty} />
          <span className="text-sm text-muted-foreground">{CATEGORY_LABEL[m.category]} · {m.code}</span>
        </div>
      </PageHeader>
      <MissionPanel mission={m} />
    </>
  )
}
