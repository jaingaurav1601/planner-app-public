import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { TaskPriorityBadge } from './TaskPriorityBadge'
import { TaskCompletionToggle } from './TaskCompletionToggle'
import type { Task } from '@/types/task.types'

interface TaskCardProps {
  task: Task
  onDelete?: (id: string) => void
  onEdit?: (task: Task) => void
}

export function TaskCard({ task, onDelete, onEdit }: TaskCardProps) {
  const isDone = task.status === 'DONE'

  return (
    <Card className={`bg-[#111827] border border-[#1e2d40] rounded-lg hover:border-indigo-500/50 transition-colors ${isDone ? 'opacity-60' : ''}`}>
      <CardContent className="py-3 px-4 flex items-start gap-3">
        <TaskCompletionToggle task={task} />
        <div className="flex-1 min-w-0">
          <p
            className={`font-medium truncate ${isDone ? 'line-through text-muted-foreground' : ''}`}
          >
            {task.title}
          </p>
          {task.description && (
            <p className="text-sm text-muted-foreground truncate mt-0.5">{task.description}</p>
          )}
          <div className="flex items-center gap-2 mt-2">
            <TaskPriorityBadge priority={task.priority} />
            {task.category && (
              <span
                data-testid="category-badge"
                className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium text-white"
                style={{ backgroundColor: task.category.color }}
              >
                {task.category.name}
              </span>
            )}
            <span className="text-xs text-muted-foreground capitalize">
              {task.status.replace('_', ' ')}
            </span>
            {task.dueDate && (
              <span className="text-xs text-muted-foreground">
                Due: {new Date(task.dueDate).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="text-xs text-muted-foreground hover:text-white ml-2 transition-colors"
              aria-label="Edit task"
            >
              Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(task.id)}
              className="text-xs text-destructive hover:underline ml-2"
            >
              Delete
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default TaskCard
