'use client'
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { useWeeklyComparison } from '@/hooks/useGamification'

export function WeeklyComparison() {
  const { data, isLoading } = useWeeklyComparison()

  if (isLoading) {
    return <div className="h-24 bg-[#111827] rounded-xl animate-pulse" />
  }

  if (!data) return null

  const xpDelta = data.xpDeltaPct
  const xpDeltaStr = xpDelta === null ? '—' : xpDelta > 0 ? `↑ ${xpDelta}% vs last` : xpDelta < 0 ? `↓ ${Math.abs(xpDelta)}% vs last` : '→ same as last'
  const xpColor = xpDelta === null || xpDelta === 0 ? 'text-amber-400' : xpDelta > 0 ? 'text-emerald-400' : 'text-red-400'

  const pdDelta = data.perfectDayDelta
  const pdStr = pdDelta > 0 ? `↑ was ${data.lastWeek.perfectDays}` : pdDelta < 0 ? `↓ was ${data.lastWeek.perfectDays}` : '→ same as last'
  const pdColor = pdDelta > 0 ? 'text-emerald-400' : pdDelta < 0 ? 'text-red-400' : 'text-amber-400'

  return (
    <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
      <CardContent className="p-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">This Week vs Last Week</p>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-lg font-bold text-emerald-400">+{data.thisWeek.xp} XP</div>
            <div className="text-xs text-muted-foreground mt-0.5">This week</div>
            <div className={`text-xs mt-1 ${xpColor}`}>{xpDeltaStr}</div>
          </div>
          <div>
            <div className="text-lg font-bold">🔥 {data.currentStreak}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Day streak</div>
            <div className="text-xs mt-1 text-muted-foreground">current</div>
          </div>
          <div>
            <div className="text-lg font-bold">{data.thisWeek.perfectDays}/7</div>
            <div className="text-xs text-muted-foreground mt-0.5">Perfect days</div>
            <div className={`text-xs mt-1 ${pdColor}`}>{pdStr}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
