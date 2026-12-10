'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export type Settings = {
  theme: 'dark' | 'light' | 'auto'
  lang: 'pl' | 'en'
  font: 0 | 1 | 2 | 3
  wide: boolean
  contrast: boolean
  motion: 'auto' | 'reduce'
}

const DEFAULTS: Settings = { theme: 'dark', lang: 'en', font: 1, wide: false, contrast: false, motion: 'auto' }
const KEY = 'brawldaily:ui-settings'

type Ctx = { settings: Settings; update: (patch: Partial<Settings>) => void }
const SettingsContext = createContext<Ctx>({ settings: DEFAULTS, update: () => {} })

export function useSettings() {
  return useContext(SettingsContext)
}

function apply(s: Settings) {
  const root = document.documentElement
  const dark = s.theme === 'auto' ? window.matchMedia('(prefers-color-scheme: dark)').matches : s.theme === 'dark'
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  root.dataset.font = String(s.font)
  root.dataset.spacing = s.wide ? 'wide' : 'normal'
  root.dataset.contrast = s.contrast ? 'high' : 'normal'
  root.dataset.motion = s.motion
  root.lang = s.lang
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const next = { ...DEFAULTS, ...JSON.parse(raw), lang: 'en' as const }
        setSettings(next)
        apply(next)
      }
    } catch {
      // ignore corrupted preferences
    }
  }, [])

  useEffect(() => {
    if (settings.theme !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => apply(settings)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [settings])

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch, lang: 'en' as const }
      localStorage.setItem(KEY, JSON.stringify(next))
      apply(next)
      return next
    })
  }, [])

  const value = useMemo(() => ({ settings, update }), [settings, update])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
