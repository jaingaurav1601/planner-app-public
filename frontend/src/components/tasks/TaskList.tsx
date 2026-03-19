'use client'

import React from 'react'
import { TaskCard } from './TaskCard'
import { useDeleteTask } from '@/hooks/useTasks'
import type { Task } from '@/types/task.types'

interface TaskListProps {
  tasks: Task[]
  isLoading?: boolean
  onEdit?: (task: Task) => void
}

export function TaskList({ tasks, isLoading, onEdit }: TaskListProps) {
  const { mutate: deleteTask } = useDeleteTask()

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />
        ))}
      </div>
    )
  }

  if (tasks.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No tasks found</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          onDelete={(id) => deleteTask(id)}
          onEdit={onEdit}
        />
      ))}
    </div>
  )
}

export default TaskList
