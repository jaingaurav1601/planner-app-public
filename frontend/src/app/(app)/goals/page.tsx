'use client'
import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GoalCard } from '@/components/goals/GoalCard'
import { GoalForm } from '@/components/goals/GoalForm'
import { HabitHeatmap } from '@/components/goals/HabitHeatmap'
import { useGoals, useDeleteGoal } from '@/hooks/useGoals'
import { useHabitAnalytics } from '@/hooks/useAnalytics'
import type { Goal } from '@/types/goal.types'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

function RecurringGoalHeatmap({ goalId }: { goalId: string }) {
  const { data, isLoading } = useHabitAnalytics(goalId)
  if (isLoading || !data) return null
  return (
    <div className="mt-3 px-3 pb-3">
      <HabitHeatmap logs={data.logs} currentStreak={data.currentStreak} />
    </div>
  )
}

export default function GoalsPage() {
  const [showForm, setShowForm] = useState(false)
  const { data, isLoading } = useGoals()
  const deleteGoal = useDeleteGoal()

  const goals: Goal[] = data?.goals ?? []
  const daily = goals.filter((g) => g.type === 'DAILY')
  const weekly = goals.filter((g) => g.type === 'WEEKLY')

  return (
    <FadeContentAny className="p-6 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            <ShinyText>Goals</ShinyText>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">Track your daily and weekly objectives.</p>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-2">
          <Plus size={16} />
          New Goal
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {daily.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-amber-700 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                Daily Goals
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {daily.map((goal) => (
                  <div key={goal.id} className="flex flex-col">
                    <GoalCard
                      goal={goal}
                      onDelete={(id) => deleteGoal.mutate(id)}
                    />
                    {goal.isRecurring && <RecurringGoalHeatmap goalId={goal.id} />}
                  </div>
                ))}
              </div>
            </section>
          )}

          {weekly.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-indigo-700 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" />
                Weekly Goals
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {weekly.map((goal) => (
                  <div key={goal.id} className="flex flex-col">
                    <GoalCard
                      goal={goal}
                      onDelete={(id) => deleteGoal.mutate(id)}
                    />
                    {goal.isRecurring && <RecurringGoalHeatmap goalId={goal.id} />}
                  </div>
                ))}
              </div>
            </section>
          )}

          {goals.length === 0 && (
            <div className="py-16 text-center text-muted-foreground">
              <p className="text-lg font-medium">No goals yet</p>
              <p className="text-sm mt-1">Create your first goal to start tracking progress.</p>
            </div>
          )}
        </>
      )}

      <GoalForm open={showForm} onClose={() => setShowForm(false)} />
    </FadeContentAny>
  )
}
