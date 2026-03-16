'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTodayTasks } from '@/hooks/useTasks'
import { TaskCompletionToggle } from '@/components/tasks/TaskCompletionToggle'
import { TaskPriorityBadge } from '@/components/tasks/TaskPriorityBadge'

export function TodayTasksList() {
  const { data, isLoading, isError } = useTodayTasks()

  return (
    <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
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
              <div key={i} className="h-10 bg-[#1a2235] animate-pulse rounded" />
            ))}
          </div>
        )}
        {!isLoading && (!data?.tasks || data.tasks.length === 0) && (
          <p className="text-slate-400 text-sm">No tasks for today</p>
        )}
        {!isLoading && data?.tasks && data.tasks.length > 0 && (
          <ul>
            {data.tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-2 border-b border-[#1e2d40] last:border-0 hover:bg-[#1a2235] px-1 rounded transition-colors">
                <TaskCompletionToggle task={task} />
                <span
                  className={
                    task.status === 'DONE'
                      ? 'line-through text-slate-500 flex-1'
                      : 'flex-1 text-slate-100'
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
