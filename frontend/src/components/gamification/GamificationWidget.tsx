'use client'
import React from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { LevelBadge } from './LevelBadge'
import { useProfile } from '@/hooks/useGamification'

export function GamificationWidget() {
  const { data, isLoading } = useProfile()

  if (isLoading) {
    return <div className="h-16 bg-[#111827] rounded-xl animate-pulse" />
  }

  if (!data) return null

  const dominant = data.levels.fitness.level >= data.levels.productivity.level
    ? data.levels.fitness
    : data.levels.productivity
  const dominantTrack = data.levels.fitness.level >= data.levels.productivity.level ? 'FITNESS' : 'PRODUCTIVITY'

  const rangeXP = dominant.next - dominant.current
  const progressXP = dominant.totalXP - dominant.current
  const pct = rangeXP === 0 ? 100 : Math.min(100, Math.round((progressXP / rangeXP) * 100))

  // XP earned today
  const todayXP = data.recentXP
    .filter(log => {
      const d = new Date(log.createdAt)
      const today = new Date()
      return d.getUTCFullYear() === today.getUTCFullYear() &&
        d.getUTCMonth() === today.getUTCMonth() &&
        d.getUTCDate() === today.getUTCDate()
    })
    .reduce((sum, l) => sum + l.amount, 0)

  const gradient = dominantTrack === 'FITNESS'
    ? 'linear-gradient(90deg,#ef4444,#f97316)'
    : 'linear-gradient(90deg,#6366f1,#8b5cf6)'

  return (
    <Link href="/profile">
      <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl hover:border-indigo-500/50 transition-colors cursor-pointer">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <LevelBadge level={dominant.level} classTitle={dominant.class} size="sm" className="flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="h-1.5 bg-[#1e2d40] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: gradient }} />
              </div>
            </div>
            <div className="text-xs font-semibold text-indigo-400 flex-shrink-0">+{todayXP} XP today</div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
