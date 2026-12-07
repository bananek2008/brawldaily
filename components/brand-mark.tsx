'use client'

import useSWR from 'swr'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export function BrandMark({ className }: { className?: string }) {
  const { data } = useSWR<{ assets?: { logo?: string | null } }>('/api/site-assets', fetcher, { revalidateOnFocus: false })
  const logo = data?.assets?.logo
  if (logo) return <img src={logo} alt="Logo BrawlDaily" className={`rounded-[22%] border-[3px] border-black object-cover ${className ?? ''}`} />
  return (
    <svg viewBox="0 0 512 512" className={className} role="img" aria-label="Logo BrawlDaily">
      <rect width="512" height="512" rx="112" fill="#172448" />
      <path d="M256 82l54 112 123 17-90 85 22 122-109-59-109 59 22-122-90-85 123-17z" fill="#ffc83d" />
    </svg>
  )
}
