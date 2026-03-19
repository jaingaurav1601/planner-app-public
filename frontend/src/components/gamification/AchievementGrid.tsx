'use client'
import React from 'react'
import type { AchievementRecord } from '@/types/gamification.types'

interface AchievementGridProps {
  achievements: AchievementRecord[]
}

const TRACK_COLOR: Record<string, string> = {
  FITNESS: 'border-emerald-500',
  PRODUCTIVITY: 'border-indigo-500',
  ANY: 'border-amber-500',
}

export function AchievementGrid({ achievements }: AchievementGridProps) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">
        Achievements{' '}
        <span className="text-indigo-400">{achievements.filter(a => a.earned).length}/{achievements.length}</span>
      </p>
      <div className="grid grid-cols-6 gap-2">
        {achievements.map((a) => (
          <div
            key={a.key}
            title={a.earned ? `${a.name}: ${a.description}` : '???'}
            className={`rounded-xl p-2.5 text-center border ${
              a.earned
                ? `bg-[#111827] ${TRACK_COLOR[a.track] ?? 'border-indigo-500'}`
                : 'bg-[#0d1420] border-dashed border-[#1e2d40] opacity-50'
            }`}
          >
            <div className={`text-xl ${a.earned ? '' : 'grayscale'}`} style={a.earned ? {} : { filter: 'grayscale(1)' }}>
              {a.earned ? a.icon : '🔒'}
            </div>
            <div className={`text-[9px] mt-1 leading-tight ${a.earned ? (TRACK_COLOR[a.track] ? 'text-current' : 'text-indigo-400') : 'text-muted-foreground'}`}>
              {a.earned ? a.name : '???'}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
