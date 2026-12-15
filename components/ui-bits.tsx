import Link from 'next/link'
import { BackButton } from './back-button'
import { AlertTriangle, Circle, Gem, Shield, Swords, Flame, Leaf } from 'lucide-react'
import { DIFFICULTY, CAPABILITY_LABEL, type Difficulty, type Capability } from '@/lib/missions'
import { BLOCKER_LABEL, type Blocker } from '@/lib/modules'
import { CurrencyMark } from './currency-mark'

export function PageHeader({ title, lead, children }: { title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <div data-editor-key="page.heading" className="rise mb-7 flex flex-col gap-2.5">
      <BackButton />
      <h1 data-editor-key="page.title" className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
      {lead && <p data-editor-key="page.lead" className="max-w-2xl leading-relaxed text-pretty text-muted-foreground">{lead}</p>}
      {children}
    </div>
  )
}

export function Card({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <section className={`bd-card rounded-3xl border border-border bg-card p-5 shadow-[0_12px_36px_-24px_rgba(0,0,0,.7)] transition-all duration-300 ${className}`}>{children}</section>
}

const DIFF_ICON = { easy: Leaf, normal: Circle, hard: Shield, expert: Flame, legendary: Gem } as const

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const d = DIFFICULTY[difficulty]
  const Icon = DIFF_ICON[difficulty] ?? Swords
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
      style={{ color: d.color, backgroundColor: `${d.color}1f`, border: `1px solid ${d.color}55` }}
    >
      <Icon className="size-3.5" aria-hidden />
      {d.label}
    </span>
  )
}

export function CapabilityBadge({ capability }: { capability: Capability }) {
  return (
    <span className="inline-flex rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground" title={CAPABILITY_LABEL[capability].hint}>
      {CAPABILITY_LABEL[capability].label}
    </span>
  )
}

export function BCAmount({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-bold text-accent">
      <CurrencyMark type="brawlcoins" className="size-5" />
      {amount} BC
    </span>
  )
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.round((value / max) * 100)
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm font-semibold">
        <span>
          {value}/{max}
        </span>
        <span>{pct}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-3 overflow-hidden rounded-full bg-secondary/90 ring-1 ring-border/70">
        <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function Unavailable({ title, summary, blockers, plan }: { title: string; summary: string; blockers: Blocker[]; plan: string[] }) {
  return (
    <>
      <PageHeader title={title} lead={summary} />
      {blockers.length > 0 && (
        <Card className="rise mb-4 border-accent/40">
          <h2 className="mb-2 flex items-center gap-2 font-heading text-lg font-semibold">
            <AlertTriangle className="size-5 text-accent" aria-hidden />
            Wymaga konfiguracji
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Ten moduł nie pokazuje danych, dopóki nie będą dostępne potwierdzone źródła. Brakuje:
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {blockers.map((b) => (
              <li key={b}>{BLOCKER_LABEL[b]}</li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="rise">
        <h2 className="mb-2 font-heading text-lg font-semibold">{blockers.length ? 'Zakres modułu' : 'Informacje'}</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          {plan.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link href="/" className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-secondary px-4 text-sm font-semibold">
          Wróć na start
        </Link>
      </Card>
    </>
  )
}
