'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTodayHabits, useCompleteHabit } from '@/hooks/useHabits'
import type { TodayHabit } from '@/types/goal.types'
// @ts-ignore
import AnimatedList from '@/components/reactbits/AnimatedList'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const AnimatedListAny = AnimatedList as any

function HabitItem({
  habit,
  onComplete,
}: {
  habit: TodayHabit
  onComplete: (taskId: string) => void
}) {
  return (
    <div className="flex items-center gap-3 py-2 border-b border-[#1e2d40] last:border-0 hover:bg-[#1a2235] px-1 rounded transition-colors">
      <input
        type="checkbox"
        aria-label={habit.title}
        checked={habit.isCompleted}
        disabled={habit.isCompleted}
        onChange={() => !habit.isCompleted && onComplete(habit.taskId)}
        className="w-4 h-4 accent-indigo-500 cursor-pointer disabled:cursor-default"
      />
      {habit.habitIcon && (
        <span className="text-base leading-none" aria-hidden="true">
          {habit.habitIcon}
        </span>
      )}
      <span
        className={
          habit.isCompleted
            ? 'line-through text-slate-500 flex-1 text-sm'
            : 'flex-1 text-slate-100 text-sm'
        }
      >
        {habit.title}
      </span>
      <span className="text-xs text-orange-400 whitespace-nowrap">
        🔥 {habit.habitStreak} {habit.habitStreak === 1 ? 'day' : 'days'}
      </span>
    </div>
  )
}

export function TodayHabitsList() {
  const { data: habits, isLoading, isError } = useTodayHabits()
  const { mutate: completeHabit } = useCompleteHabit()

  const completed = habits?.filter((h) => h.isCompleted).length ?? 0
  const total = habits?.length ?? 0
  const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0

  return (
    <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
      <CardHeader>
        <CardTitle>Today&apos;s Habits</CardTitle>
      </CardHeader>
      <CardContent>
        {isError && (
          <p className="text-sm text-destructive">Failed to load habits</p>
        )}

        {isLoading && (
          <div className="space-y-2" data-testid="habits-loading">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-[#1a2235] animate-pulse rounded" />
            ))}
          </div>
        )}

        {!isLoading && total > 0 && (
          <div className="mb-3">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>{completed}/{total} completed</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-1.5 bg-[#1e2d40] rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {!isLoading && total === 0 && (
          <p className="text-slate-400 text-sm">No habits today</p>
        )}

        {!isLoading && habits && total > 0 && (
          <AnimatedListAny
            items={habits.map((habit) => (
              <HabitItem
                key={habit.taskId}
                habit={habit}
                onComplete={completeHabit}
              />
            ))}
            showGradients={false}
            enableArrowNavigation={false}
            displayScrollbar={false}
            itemClassName="!p-0 !bg-transparent border-0"
          />
        )}
      </CardContent>
    </Card>
  )
}

export default TodayHabitsList
