'use client'
import React from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { format } from 'date-fns'

interface CompletionRateDataPoint {
  date: string
  total: number
  completed: number
  rate: number
}

interface CompletionRateChartProps {
  data: CompletionRateDataPoint[]
}

export function CompletionRateChart({ data }: CompletionRateChartProps) {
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
    ratePercent: Math.round(d.rate * 100),
  }))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={formatted} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis
          domain={[0, 100]}
          tickFormatter={(v) => `${v}%`}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={40}
        />
        <Tooltip formatter={(value) => [`${value}%`, 'Completion Rate']} />
        <Legend />
        <Line
          type="monotone"
          dataKey="ratePercent"
          name="Completion Rate"
          stroke="#6366f1"
          strokeWidth={2}
          dot={{ r: 3 }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

export default CompletionRateChart
