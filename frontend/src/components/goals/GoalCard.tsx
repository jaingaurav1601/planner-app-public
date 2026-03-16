'use client'
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import type { Goal, GoalProgress } from '@/types/goal.types'

interface GoalCardProps {
  goal: Goal
  progress?: GoalProgress
  onDelete?: (id: string) => void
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

export function GoalCard({ goal, progress, onDelete }: GoalCardProps) {
  const accentBorder = goal.type === 'DAILY' ? 'border-l-4 border-amber-500' : 'border-l-4 border-indigo-500'

  return (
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
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(goal.id)}
              aria-label="Delete goal"
              className="text-xs text-destructive hover:underline flex-shrink-0"
            >
              Delete
            </button>
          )}
        </div>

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
}

export default GoalCard
