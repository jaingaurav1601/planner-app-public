'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTasks } from '@/hooks/useTasks'

export function ActivityFeed() {
  const { data, isLoading, isError } = useTasks({ status: 'DONE', limit: '5' })

  const recentDone = data?.tasks ?? []

  return (
    <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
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
              <div key={i} className="h-8 bg-[#1a2235] animate-pulse rounded" />
            ))}
          </div>
        )}
        {!isLoading && recentDone.length === 0 && (
          <p className="text-slate-400 text-sm">No recent activity</p>
        )}
        {!isLoading && recentDone.length > 0 && (
          <ul>
            {recentDone.map((task) => (
              <li key={task.id} className="flex items-center gap-2 text-sm py-2 border-b border-[#1e2d40] last:border-0 hover:bg-[#1a2235] px-1 rounded transition-colors">
                <span className="text-green-500">&#10003;</span>
                <span className="text-slate-400 line-through">{task.title}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export default ActivityFeed
