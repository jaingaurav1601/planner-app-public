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

interface CategoryDataPoint {
  category: string
  total: number
  completed: number
}

interface ProductivityByCategoryChartProps {
  data: CategoryDataPoint[]
}

export function ProductivityByCategoryChart({ data }: ProductivityByCategoryChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        No data available for this period
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="category" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={32} />
        <Tooltip />
        <Legend />
        <Bar dataKey="total" name="Total" fill="#e5e7eb" radius={[3, 3, 0, 0]} />
        <Bar dataKey="completed" name="Completed" fill="#f59e0b" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export default ProductivityByCategoryChart
