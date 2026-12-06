'use client'

import { useSettings, type Settings } from './settings-provider'
import { Card } from './ui-bits'

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl bg-secondary p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-xl px-2 text-sm font-semibold transition-colors ${value === o.value ? 'bg-primary text-primary-foreground' : 'text-foreground/80'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-muted-foreground">{desc}</p>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-secondary border border-border'}`}
      >
        <span className={`absolute top-1 size-6 rounded-full bg-foreground transition-all ${checked ? 'left-7' : 'left-1'}`} />
      </button>
    </div>
  )
}

export function SettingsPanel() {
  const { settings, update } = useSettings()
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => update({ [k]: v } as Partial<Settings>)

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-lg font-semibold">Motyw</h2>
          <Segmented label="Motyw" value={settings.theme} onChange={set('theme')} options={[{ value: 'dark', label: 'Ciemny' }, { value: 'light', label: 'Jasny' }, { value: 'auto', label: 'Auto' }]} />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-lg font-semibold">Język</h2>
          <Segmented label="Język" value={settings.lang} onChange={set('lang')} options={[{ value: 'pl', label: 'Polski' }, { value: 'en', label: 'English' }]} />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-lg font-semibold">Rozmiar tekstu</h2>
          <Segmented label="Rozmiar tekstu" value={settings.font} onChange={set('font')} options={[{ value: 0, label: 'S' }, { value: 1, label: 'M' }, { value: 2, label: 'L' }, { value: 3, label: 'XL' }]} />
        </div>
      </Card>
      <Card className="divide-y divide-border">
        <Toggle label="Większe odstępy" desc="Zwiększa interlinię i odstępy między literami." checked={settings.wide} onChange={set('wide')} />
        <Toggle label="Wysoki kontrast" desc="Wyraźniejsze obramowania i tekst pomocniczy." checked={settings.contrast} onChange={set('contrast')} />
        <Toggle label="Ogranicz animacje" desc="Wyłącza przejścia i animacje wejścia." checked={settings.motion === 'reduce'} onChange={(v) => update({ motion: v ? 'reduce' : 'auto' })} />
      </Card>
      <p className="text-sm text-muted-foreground">Preferencje są zapisywane lokalnie w tej przeglądarce. Ustawienia konta i prywatności znajdziesz niżej, w sekcji Konto.</p>
    </div>
  )
}
