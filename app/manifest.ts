import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BrawlDaily',
    short_name: 'BrawlDaily',
    description: 'Codzienne misje, osiągnięcia i rankingi dla graczy Brawl Stars.',
    start_url: '/',
    display: 'standalone',
    background_color: '#070d1c',
    theme_color: '#070d1c',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  }
}
