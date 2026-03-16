'use client'

import React from 'react'
import { useCompleteTask } from '@/hooks/useTasks'
import type { Task } from '@/types/task.types'

interface TaskCompletionToggleProps {
  task: Task
}

export function TaskCompletionToggle({ task }: TaskCompletionToggleProps) {
  const { mutate: completeTask, isPending } = useCompleteTask()
  const isDone = task.status === 'DONE'

  return (
    <button
      type="button"
      aria-label={isDone ? 'Task completed' : 'Mark as complete'}
      disabled={isDone || isPending}
      onClick={() => !isDone && completeTask(task.id)}
      className={`h-5 w-5 rounded border flex items-center justify-center flex-shrink-0 transition-colors ${
        isDone
          ? 'bg-green-500 border-green-500 text-white cursor-default'
          : 'border-muted-foreground hover:border-primary cursor-pointer'
      } disabled:opacity-50`}
    >
      {isDone && (
        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      )}
    </button>
  )
}

export default TaskCompletionToggle
