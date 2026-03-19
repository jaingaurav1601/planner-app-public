'use client'

import React from 'react'
import { StatsCard } from './StatsCard'
import { StreakWidget } from './StreakWidget'
import { GoalProgressCard } from './GoalProgressCard'
import { TodayTasksList } from './TodayTasksList'
import { TodayHabitsList } from './TodayHabitsList'
import { ActivityFeed } from './ActivityFeed'
import { useStreaks } from '@/hooks/useStreaks'
import { useTodayGoal, useThisWeekGoal } from '@/hooks/useGoals'
import { useAnalyticsSummary } from '@/hooks/useAnalytics'
import { GamificationWidget } from '@/components/gamification/GamificationWidget'

export function DashboardGrid() {
  const { data: streakData, isLoading: streakLoading, isError: streakError } = useStreaks()
  const { data: todayGoal, isError: todayGoalError } = useTodayGoal()
  const { data: weekGoal, isError: weekGoalError } = useThisWeekGoal()
  const { data: summary, isLoading: summaryLoading, isError: summaryError } = useAnalyticsSummary()

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Stats Row */}
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Overview</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Tasks"
          value={summaryLoading ? '—' : (summary?.totalTasks ?? 0)}
        />
        <StatsCard
          title="Completed Today"
          value={summaryLoading ? '—' : (summary?.completedTasks ?? 0)}
        />
        <StatsCard
          title="Current Streak"
          value={streakLoading ? '—' : (streakData?.currentStreak ?? 0)}
          subtitle="days"
        />
        <StatsCard
          title="Active Goals"
          value={summaryLoading ? '—' : (summary?.activeGoals ?? 0)}
        />
      </div>

      {(summaryError || streakError || todayGoalError || weekGoalError) && (
        <p className="text-sm text-destructive">Failed to load</p>
      )}

      {/* Streak + Goals Row */}
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Progress</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StreakWidget
          currentStreak={streakData?.currentStreak ?? 0}
          longestStreak={streakData?.longestStreak ?? 0}
          freezesAvailable={streakData?.freezesAvailable ?? 0}
        />
        <GoalProgressCard
          goal={todayGoal?.goal ?? null}
          progress={todayGoal?.progress ?? null}
          label="Daily Goal"
        />
        <GoalProgressCard
          goal={weekGoal?.goal ?? null}
          progress={weekGoal?.progress ?? null}
          label="Weekly Goal"
        />
      </div>

      {/* XP Widget */}
      <GamificationWidget />

      {/* Habits Row */}
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Habits</p>
      <TodayHabitsList />

      {/* Tasks + Activity Row */}
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Today</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TodayTasksList />
        <ActivityFeed />
      </div>
    </div>
  )
}

export default DashboardGrid
