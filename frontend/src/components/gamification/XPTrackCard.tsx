'use client'
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import type { TrackLevel } from '@/types/gamification.types'

interface XPTrackCardProps {
  track: 'FITNESS' | 'PRODUCTIVITY'
  data: TrackLevel
}

const TRACK_CONFIG = {
  FITNESS: {
    label: '🏋️ Fitness XP',
    gradient: 'linear-gradient(90deg,#ef4444,#f97316)',
    color: 'text-orange-400',
  },
  PRODUCTIVITY: {
    label: '⚡ Productivity XP',
    gradient: 'linear-gradient(90deg,#6366f1,#8b5cf6)',
    color: 'text-indigo-400',
  },
}

export function XPTrackCard({ track, data }: XPTrackCardProps) {
  const config = TRACK_CONFIG[track]
  const rangeXP = data.next - data.current
  const progressXP = data.totalXP - data.current
  const pct = rangeXP === 0 ? 100 : Math.min(100, Math.round((progressXP / rangeXP) * 100))
  const toNext = data.next - data.totalXP

  return (
    <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
      <CardContent className="p-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-semibold">{config.label}</span>
          <span className="text-xs text-muted-foreground">{data.class} · Lvl {data.level}</span>
        </div>
        <div className="h-1.5 bg-[#1e2d40] rounded-full mb-2 overflow-hidden">
          <div
            data-testid="xp-progress-bar"
            style={{ width: `${pct}%`, background: config.gradient }}
            className="h-full rounded-full transition-all"
          />
        </div>
        <div className="text-xs text-muted-foreground">
          {data.totalXP.toLocaleString()} / {data.next.toLocaleString()} XP · {toNext.toLocaleString()} to {/* next class */}
          {['Peasant','Squire','Knight','Warrior','Champion','Hero','Titan','God'][data.level] ?? 'Max'}
        </div>
      </CardContent>
    </Card>
  )
}
