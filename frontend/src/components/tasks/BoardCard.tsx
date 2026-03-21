'use client'

import React from 'react'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Card, CardContent } from '@/components/ui/card'
import { TaskPriorityBadge } from './TaskPriorityBadge'
import type { Task } from '@/types/task.types'

interface BoardCardProps {
  task: Task
  onEdit?: (task: Task) => void
}

export function BoardCard({ task, onEdit }: BoardCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { status: task.status },
  })

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : undefined,
  }

  const isDone = task.status === 'DONE'

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`bg-[#111827] border border-[#1e2d40] rounded-lg hover:border-indigo-500/50 transition-colors cursor-grab active:cursor-grabbing ${
        isDone ? 'opacity-60' : ''
      }`}
    >
      <CardContent className="py-2.5 px-3">
        <div className="flex items-start justify-between gap-1">
          <p className={`text-sm font-medium truncate ${isDone ? 'line-through text-muted-foreground' : ''}`}>
            {task.title}
          </p>
          {onEdit && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onEdit(task) }}
              className="text-xs text-muted-foreground hover:text-white flex-shrink-0 transition-colors"
              aria-label="Edit task"
            >
              Edit
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 mt-1.5">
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
          {task.dueDate && (
            <span className="text-xs text-muted-foreground">
              {new Date(task.dueDate).toLocaleDateString()}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
