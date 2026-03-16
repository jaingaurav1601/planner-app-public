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
  Cell,
} from 'recharts'
import { format } from 'date-fns'

interface StreakHistoryDataPoint {
  date: string
  taskCount: number
  hadActivity: boolean
}

interface StreakHistoryChartProps {
  data: StreakHistoryDataPoint[]
}

export function StreakHistoryChart({ data }: StreakHistoryChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        No data available for this period
      </div>
    )
  }

  const formatted = data.map((d) => ({
    ...d,
    label: (() => {
      try {
        return format(new Date(d.date), 'MMM d')
      } catch {
        return d.date
      }
    })(),
  }))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={formatted} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={32} />
        <Tooltip formatter={(value) => [value, 'Tasks Completed']} />
        <Bar dataKey="taskCount" name="Tasks" radius={[3, 3, 0, 0]}>
          {formatted.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={entry.hadActivity ? '#6366f1' : '#e5e7eb'}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default StreakHistoryChart
