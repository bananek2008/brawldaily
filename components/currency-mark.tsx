'use client'

import useSWR from 'swr'

type AssetKey = 'brawlcoins' | 'xp'
const fetcher = (url: string) => fetch(url).then((r) => r.json())

export function CurrencyMark({ type, className = 'size-5' }: { type: AssetKey; className?: string }) {
  const { data } = useSWR<{ assets?: Record<string, string | null> }>('/api/site-assets', fetcher, { revalidateOnFocus: false })
  const src = data?.assets?.[type]
  return src
    ? <img src={src} alt="" aria-hidden="true" className={`bd-currency-mark inline-block shrink-0 align-middle object-contain ${className}`} />
    : <span aria-hidden="true" className={`bd-currency-mark inline-flex shrink-0 items-center justify-center self-center align-middle leading-none rounded-full font-black ${type === 'brawlcoins' ? 'bg-amber-400 text-amber-950' : 'bg-fuchsia-500 text-white'} ${className}`}>{type === 'brawlcoins' ? 'BC' : 'XP'}</span>
}
