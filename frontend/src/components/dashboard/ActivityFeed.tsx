'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTasks } from '@/hooks/useTasks'

export function ActivityFeed() {
  const { data, isLoading, isError } = useTasks({ status: 'DONE', limit: '5' })

  const recentDone = data?.tasks ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
      </CardHeader>
      <CardContent>
        {isError && (
          <p className="text-sm text-destructive">Failed to load</p>
        )}
        {isLoading && (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-8 bg-muted animate-pulse rounded" />
            ))}
          </div>
        )}
        {!isLoading && recentDone.length === 0 && (
          <p className="text-muted-foreground text-sm">No recent activity</p>
        )}
        {!isLoading && recentDone.length > 0 && (
          <ul className="space-y-2">
            {recentDone.map((task) => (
              <li key={task.id} className="flex items-center gap-2 text-sm">
                <span className="text-green-500">&#10003;</span>
                <span className="text-muted-foreground line-through">{task.title}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export default ActivityFeed
