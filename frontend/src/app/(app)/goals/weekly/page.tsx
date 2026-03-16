'use client'
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useThisWeekGoal } from '@/hooks/useGoals'
import { useStreakHistory } from '@/hooks/useAnalytics'
import { WeeklyGoalCalendar } from '@/components/goals/WeeklyGoalCalendar'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function WeeklyGoalPage() {
  const { data, isLoading } = useThisWeekGoal()
  const { data: streakData } = useStreakHistory(7)
  const goal = data?.goal ?? null
  const progress = data?.progress

  const activities = (streakData ?? []) as Array<{ date: string; taskCount: number; hadActivity: boolean }>

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-40 bg-muted animate-pulse rounded" />
        <div className="h-40 bg-muted animate-pulse rounded-xl" />
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Link href="/goals" className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">This Week&apos;s Goal</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Stay on track across the week.</p>
        </div>
      </div>

      {!goal ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <p className="text-lg font-medium">No weekly goal set</p>
            <p className="text-sm mt-1">
              <Link href="/goals" className="text-indigo-600 hover:underline">
                Create a weekly goal
              </Link>{' '}
              to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-indigo-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">{goal.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {progress && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-semibold text-indigo-700">{progress.percentage}%</span>
                  </div>
                  <div className="h-3 rounded-full bg-indigo-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{ width: `${Math.min(progress.percentage, 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {progress.done} of {progress.total} tasks completed
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Weekly Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <WeeklyGoalCalendar activities={activities} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
