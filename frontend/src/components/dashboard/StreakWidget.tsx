'use client'
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
// @ts-ignore
import CountUp from '@/components/reactbits/CountUp'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CountUpAny = CountUp as any

interface StreakWidgetProps {
  currentStreak: number
  longestStreak: number
  freezesAvailable: number
}

export function StreakWidget({ currentStreak, longestStreak, freezesAvailable }: StreakWidgetProps) {
  return (
    <Card className="bg-gradient-to-br from-[#111827] to-[#1a1040] border border-[#1e2d40] rounded-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="drop-shadow-[0_0_8px_rgba(251,146,60,0.8)]">🔥</span>
          <span>Streak</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2">
          <span className="text-4xl font-bold text-white" style={{ fontFamily: "'Syne', sans-serif" }}>
            <CountUpAny to={currentStreak} duration={1.5} />
          </span>
          <span className="text-slate-400">days</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-slate-400">Longest</p>
            <p className="font-semibold text-white"><span>{longestStreak}</span> days</p>
          </div>
          <div>
            <p className="text-slate-400">Freezes</p>
            <p className="font-semibold text-white"><span>{freezesAvailable}</span> left</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default StreakWidget
