'use client'
import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTodayGoal } from '@/hooks/useGoals'
import { useReminders, useDeleteReminder } from '@/hooks/useReminders'
import { ReminderForm } from '@/components/reminders/ReminderForm'
import { ReminderList } from '@/components/reminders/ReminderList'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function DailyGoalPage() {
  const { data, isLoading } = useTodayGoal()
  const goal = data?.goal ?? null
  const progress = data?.progress

  const { data: remindersData, refetch: refetchReminders } = useReminders(goal?.id)
  const reminders = remindersData?.reminders ?? []
  const deleteReminder = useDeleteReminder()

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
          <h1 className="text-2xl font-bold">Today&apos;s Daily Goal</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Focus on what matters today.</p>
        </div>
      </div>

      {!goal ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <p className="text-lg font-medium">No daily goal set</p>
            <p className="text-sm mt-1">
              <Link href="/goals" className="text-indigo-600 hover:underline">
                Create a daily goal
              </Link>{' '}
              to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-amber-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">{goal.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {progress && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-semibold text-amber-700">{progress.percentage}%</span>
                  </div>
                  <div className="h-3 rounded-full bg-amber-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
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
              <CardTitle className="text-base">Reminders</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ReminderForm taskId={goal.id} onCreated={refetchReminders} />
              <ReminderList
                reminders={reminders}
                onDelete={(id) => deleteReminder.mutate(id)}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
