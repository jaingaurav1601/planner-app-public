'use client'
import React, { useState } from 'react'
import { format, subDays } from 'date-fns'
import { ChartContainer } from '@/components/analytics/ChartContainer'
import { CompletionRateChart } from '@/components/analytics/CompletionRateChart'
import { StreakHistoryChart } from '@/components/analytics/StreakHistoryChart'
import { GoalCompletionChart } from '@/components/analytics/GoalCompletionChart'
import { ProductivityByCategoryChart } from '@/components/analytics/ProductivityByCategoryChart'
import { useCompletionRate, useStreakHistory, useGoalCompletion, useProductivityByCategory } from '@/hooks/useAnalytics'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function AnalyticsPage() {
  const [startDate, setStartDate] = useState(() => format(subDays(new Date(), 30), 'yyyy-MM-dd'))
  const [endDate, setEndDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))

  const completionRate = useCompletionRate(startDate, endDate)
  const streakHistory = useStreakHistory(30)
  const goalCompletion = useGoalCompletion({ startDate, endDate })
  const productivityByCategory = useProductivityByCategory({ startDate, endDate })

  return (
    <FadeContentAny className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          <ShinyText>Analytics</ShinyText>
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Visualize your productivity trends.</p>
      </div>

      {/* Date range picker */}
      <div className="flex items-end gap-4 flex-wrap">
        <div className="space-y-1.5">
          <Label htmlFor="startDate">From</Label>
          <Input
            id="startDate"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-40"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="endDate">To</Label>
          <Input
            id="endDate"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-40"
          />
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer title="Completion Rate" isLoading={completionRate.isLoading}>
          <CompletionRateChart data={completionRate.data ?? []} />
        </ChartContainer>

        <ChartContainer title="Streak History" isLoading={streakHistory.isLoading}>
          <StreakHistoryChart data={streakHistory.data ?? []} />
        </ChartContainer>

        <ChartContainer title="Goal Completion" isLoading={goalCompletion.isLoading}>
          <GoalCompletionChart data={goalCompletion.data ?? []} />
        </ChartContainer>

        <ChartContainer title="Productivity by Category" isLoading={productivityByCategory.isLoading}>
          <ProductivityByCategoryChart data={productivityByCategory.data ?? []} />
        </ChartContainer>
      </div>
    </FadeContentAny>
  )
}
