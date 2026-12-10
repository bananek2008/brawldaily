'use client'

import useSWR from 'swr'

const fetcher = (url: string) => fetch(url, { cache: 'no-store' }).then((r) => r.json())

export function BrandMark({ className, src, ...props }: { className?: string; src?: string | null; 'data-editor-id'?: string }) {
  const { data, isLoading } = useSWR<{ assets?: { logo?: string | null } }>(src === undefined ? '/api/site-assets' : null, fetcher, {
    revalidateOnMount: true,
    revalidateOnFocus: true,
    dedupingInterval: 0,
  })
  const logo = src === undefined ? data?.assets?.logo : src
  if (isLoading && !data) {
    return <span aria-hidden className={`inline-block shrink-0 rounded-[22%] border border-white/10 bg-secondary/70 ${className ?? ''}`} {...props} />
  }
  if (logo) return <img src={logo} alt="Logo BrawlDaily" className={`rounded-[22%] border-[3px] border-black object-cover ${className ?? ''}`} {...props} />
  return (
    <svg viewBox="0 0 512 512" {...props} className={className} role="img" aria-label="Logo BrawlDaily">
      <rect width="512" height="512" rx="112" fill="#172448" />
      <path d="M256 82l54 112 123 17-90 85 22 122-109-59-109 59 22-122-90-85 123-17z" fill="#ffc83d" />
    </svg>
  )
}
