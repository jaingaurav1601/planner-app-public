'use client'
import React from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

interface GoalCompletionDataPoint {
  label?: string
  title?: string
  total: number
  completed: number
}

interface GoalCompletionChartProps {
  data: GoalCompletionDataPoint[]
}

export function GoalCompletionChart({ data }: GoalCompletionChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        No data available for this period
      </div>
    )
  }

  const formatted = data.map((d) => ({
    ...d,
    name: d.label ?? d.title ?? 'Goal',
  }))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={formatted} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={32} />
        <Tooltip />
        <Legend />
        <Bar dataKey="total" name="Total Tasks" fill="#e5e7eb" radius={[3, 3, 0, 0]} />
        <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export default GoalCompletionChart
