'use client'
import React from 'react'

interface HabitLog {
  date: string
  missed: boolean
}

interface HabitHeatmapProps {
  logs: HabitLog[]
  currentStreak: number
}

export function HabitHeatmap({ logs, currentStreak }: HabitHeatmapProps) {
  const logMap = new Map(logs.map((l) => [l.date, l.missed]))

  // Build last 30 days
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (29 - i))
    const key = d.toISOString().split('T')[0]
    const missed = logMap.get(key)
    return { key, missed }
  })

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400">Last 30 days</span>
        <span className="text-sm text-amber-400">🔥 {currentStreak} day streak</span>
      </div>
      <figure aria-label="Habit activity for the last 30 days" className="flex gap-1 flex-wrap m-0">
        {days.map((day) => (
          <div
            key={day.key}
            title={day.key}
            role="img"
            aria-label={`${day.key}: ${day.missed === undefined ? 'no data' : day.missed ? 'missed' : 'completed'}`}
            className={`w-5 h-5 rounded-sm ${
              day.missed === undefined
                ? 'bg-[#1e2433]'
                : day.missed
                ? 'bg-red-900/60'
                : 'bg-green-500/80'
            }`}
          />
        ))}
      </figure>
      <div className="flex gap-3 text-xs text-slate-500">
        <span><span className="inline-block w-3 h-3 bg-green-500/80 rounded-sm mr-1" />Done</span>
        <span><span className="inline-block w-3 h-3 bg-red-900/60 rounded-sm mr-1" />Missed</span>
        <span><span className="inline-block w-3 h-3 bg-[#1e2433] rounded-sm mr-1" />No data</span>
      </div>
    </div>
  )
}
