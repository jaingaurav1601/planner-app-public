'use client'
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import type { Goal, GoalProgress } from '@/types/goal.types'
// @ts-ignore
import SpotlightCard from '@/components/reactbits/SpotlightCard'
// @ts-ignore
import StarBorder from '@/components/reactbits/StarBorder'

interface GoalCardProps {
  goal: Goal
  progress?: GoalProgress
  onDelete?: (id: string) => void
  habitStreak?: number
  isHabitComplete?: boolean
}

const typeColors: Record<string, string> = {
  DAILY: 'bg-amber-950 text-amber-400 border-amber-800',
  WEEKLY: 'bg-indigo-950 text-indigo-400 border-indigo-800',
}

const statusColors: Record<string, string> = {
  ACTIVE: 'bg-emerald-950 text-emerald-400 border-emerald-800',
  COMPLETED: 'bg-emerald-950 text-emerald-400 border-emerald-800',
  FAILED: 'bg-red-950 text-red-400 border-red-800',
  ARCHIVED: 'bg-slate-800 text-slate-400 border-slate-700',
}

const progressBarColors: Record<string, string> = {
  DAILY: 'bg-amber-500',
  WEEKLY: 'bg-indigo-500',
}

export function GoalCard({ goal, progress, onDelete, habitStreak, isHabitComplete }: GoalCardProps) {
  const accentBorder = goal.type === 'DAILY' ? 'border-l-4 border-amber-500' : 'border-l-4 border-indigo-500'

  const cardContent = (
    <Card className={`bg-[#111827] border border-[#1e2d40] hover:shadow-md transition-shadow ${accentBorder}`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-base truncate">{goal.title}</h3>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${typeColors[goal.type] ?? ''}`}
              >
                {goal.type}
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${statusColors[goal.status] ?? ''}`}
              >
                {goal.status}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {goal.isRecurring && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-violet-950 text-violet-300 border border-violet-700">
                🔁 {goal.type}
              </span>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(goal.id)}
                aria-label="Delete goal"
                className="text-xs text-destructive hover:underline"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        {goal.isRecurring && (
          <div className="mt-3 flex items-center gap-3 flex-wrap">
            {isHabitComplete !== undefined && (
              <span className={`text-xs font-medium ${isHabitComplete ? 'text-emerald-400' : 'text-amber-400'}`}>
                {isHabitComplete ? '✓ Complete' : '⏳ Pending'}
              </span>
            )}
            {habitStreak !== undefined && (
              <span className="text-xs font-medium text-orange-400">
                🔥 {habitStreak} day streak
              </span>
            )}
          </div>
        )}

        {progress && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-semibold">{progress.percentage}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#1e2d40] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${progressBarColors[goal.type] ?? 'bg-primary'}`}
                style={{ width: `${Math.min(progress.percentage, 100)}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {progress.done} / {progress.total} tasks
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )

  if (!goal.isRecurring) {
    return cardContent
  }

  const spotlightWrapped = (
    <SpotlightCard spotlightColor="rgba(124, 58, 237, 0.2)">
      {cardContent}
    </SpotlightCard>
  )

  if (habitStreak !== undefined && habitStreak >= 3) {
    return (
      <StarBorder as="div" color="rgba(124, 58, 237, 0.8)" speed="4s">
        {spotlightWrapped}
      </StarBorder>
    )
  }

  return spotlightWrapped
}

export default GoalCard
