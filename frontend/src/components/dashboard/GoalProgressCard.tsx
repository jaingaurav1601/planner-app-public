import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { Goal, GoalProgress } from '@/types/goal.types'

interface GoalProgressCardProps {
  goal: Goal | null
  progress: GoalProgress | null
  label?: string
}

export function GoalProgressCard({ goal, progress, label }: GoalProgressCardProps) {
  const isDaily = goal?.type === 'DAILY'
  const accentBorder = isDaily ? 'border-l-4 border-amber-500' : 'border-l-4 border-indigo-500'
  const progressBarColor = isDaily ? 'bg-amber-500' : 'bg-indigo-500'

  if (!goal || !progress) {
    return (
      <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-slate-400">
            {label ?? 'Goal Progress'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-400 text-sm">No goal set</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={`bg-[#111827] border border-[#1e2d40] rounded-xl ${accentBorder}`}>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-slate-400">
          {label ?? 'Goal Progress'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="font-semibold mb-2 text-white">{goal.title}</p>
        <div className="h-2 rounded-full bg-[#1e2d40] overflow-hidden mb-2">
          <div
            className={`h-full rounded-full transition-all ${progressBarColor}`}
            style={{ width: `${Math.min(progress.percentage, 100)}%` }}
          />
        </div>
        <p className="text-sm text-slate-400">
          {progress.done}/{progress.total} tasks &mdash; {progress.percentage}%
        </p>
      </CardContent>
    </Card>
  )
}

export default GoalProgressCard
