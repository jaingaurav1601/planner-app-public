'use client'
import React from 'react'
import { useLinkTaskToGoal, useUnlinkTaskFromGoal } from '@/hooks/useGoals'
import { useTasks } from '@/hooks/useTasks'
import type { Goal } from '@/types/goal.types'

interface GoalTaskLinkerProps {
  goal: Goal
  linkedTaskIds: string[]
}

export function GoalTaskLinker({ goal, linkedTaskIds }: GoalTaskLinkerProps) {
  const { data: tasksData, isLoading } = useTasks()
  const linkTask = useLinkTaskToGoal()
  const unlinkTask = useUnlinkTaskFromGoal()

  const tasks = tasksData?.tasks ?? []

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading tasks…</p>
  }

  if (tasks.length === 0) {
    return <p className="text-sm text-muted-foreground">No tasks available to link.</p>
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-muted-foreground mb-2">Link tasks to this goal</p>
      {tasks.map((task) => (
        <label key={task.id} className="flex items-center gap-2 cursor-pointer group">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-gray-300"
            checked={linkedTaskIds.includes(task.id)}
            onChange={(e) => {
              if (e.target.checked) {
                linkTask.mutate({ goalId: goal.id, taskId: task.id })
              } else {
                unlinkTask.mutate({ goalId: goal.id, taskId: task.id })
              }
            }}
          />
          <span className="text-sm group-hover:text-foreground transition-colors">{task.title}</span>
        </label>
      ))}
    </div>
  )
}

export default GoalTaskLinker
