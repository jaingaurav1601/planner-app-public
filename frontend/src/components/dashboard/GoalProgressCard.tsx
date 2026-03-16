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
  if (!goal || !progress) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {label ?? 'Goal Progress'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">No goal set</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label ?? 'Goal Progress'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="font-semibold mb-2">{goal.title}</p>
        <Progress value={progress.percentage} className="mb-2" />
        <p className="text-sm text-muted-foreground">
          {progress.done}/{progress.total} tasks &mdash; {progress.percentage}%
        </p>
      </CardContent>
    </Card>
  )
}

export default GoalProgressCard
