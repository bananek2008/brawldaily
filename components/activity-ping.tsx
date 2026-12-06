'use client'

import { useEffect } from 'react'
import { send } from './use-api'

export function ActivityPing({ kind }: { kind: 'read_guide' | 'read_legal' | 'view_brawler' }) {
  useEffect(() => {
    void send('/api/activity', 'POST', { kind })
  }, [kind])
  return null
}
