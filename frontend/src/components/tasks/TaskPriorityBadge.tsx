import React from 'react'
import type { Priority } from '@/types/task.types'

interface TaskPriorityBadgeProps {
  priority: Priority
}

const priorityStyles: Record<Priority, string> = {
  LOW: 'bg-emerald-950 text-emerald-400 border border-emerald-800',
  MEDIUM: 'bg-blue-950 text-blue-400 border border-blue-800',
  HIGH: 'bg-orange-950 text-orange-400 border border-orange-800',
  URGENT: 'bg-red-950 text-red-400 border border-red-800',
}

export function TaskPriorityBadge({ priority }: TaskPriorityBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${priorityStyles[priority]}`}
    >
      {priority}
    </span>
  )
}

export default TaskPriorityBadge
