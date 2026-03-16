'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTodayTasks } from '@/hooks/useTasks'
import { TaskCompletionToggle } from '@/components/tasks/TaskCompletionToggle'
import { TaskPriorityBadge } from '@/components/tasks/TaskPriorityBadge'

export function TodayTasksList() {
  const { data, isLoading, isError } = useTodayTasks()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Today&apos;s Tasks</CardTitle>
      </CardHeader>
      <CardContent>
        {isError && (
          <p className="text-sm text-destructive">Failed to load</p>
        )}
        {isLoading && (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-muted animate-pulse rounded" />
            ))}
          </div>
        )}
        {!isLoading && (!data?.tasks || data.tasks.length === 0) && (
          <p className="text-muted-foreground text-sm">No tasks for today</p>
        )}
        {!isLoading && data?.tasks && data.tasks.length > 0 && (
          <ul className="space-y-2">
            {data.tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-1">
                <TaskCompletionToggle task={task} />
                <span
                  className={
                    task.status === 'DONE'
                      ? 'line-through text-muted-foreground flex-1'
                      : 'flex-1'
                  }
                >
                  {task.title}
                </span>
                <TaskPriorityBadge priority={task.priority} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export default TodayTasksList
