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
  DAILY: 'bg-amber-100 text-amber-800 border-amber-200',
  WEEKLY: 'bg-indigo-100 text-indigo-800 border-indigo-200',
}

const statusColors: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-green-800 border-green-200',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  FAILED: 'bg-red-100 text-red-800 border-red-200',
  ARCHIVED: 'bg-gray-100 text-gray-600 border-gray-200',
}

const progressBarColors: Record<string, string> = {
  DAILY: 'bg-amber-500',
  WEEKLY: 'bg-indigo-500',
}

export function GoalCard({ goal, progress, onDelete }: GoalCardProps) {
  return (
    <Card className="hover:shadow-md transition-shadow">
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
            <div className="h-2 rounded-full bg-muted overflow-hidden">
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
