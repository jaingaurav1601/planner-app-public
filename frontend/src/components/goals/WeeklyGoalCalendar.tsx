'use client'
import React from 'react'
import { format, startOfWeek, addDays } from 'date-fns'

interface DayActivity {
  date: string
  hadActivity: boolean
  taskCount?: number
}

interface WeeklyGoalCalendarProps {
  activities?: DayActivity[]
}

export function WeeklyGoalCalendar({ activities = [] }: WeeklyGoalCalendarProps) {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  const activityMap = new Map(activities.map((a) => [a.date.split('T')[0], a]))

  return (
    <div className="flex gap-2">
      {days.map((day) => {
        const dateStr = format(day, 'yyyy-MM-dd')
        const activity = activityMap.get(dateStr)
        const hasActivity = activity?.hadActivity ?? false
        const isToday = dateStr === format(new Date(), 'yyyy-MM-dd')

        return (
          <div
            key={dateStr}
            className={`flex flex-col items-center gap-1 flex-1`}
          >
            <span className="text-xs text-muted-foreground font-medium">
              {format(day, 'EEE')}
            </span>
            <div
              className={`
                w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold transition-colors
                ${isToday ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}
                ${hasActivity
                  ? 'bg-indigo-500 text-white'
                  : 'bg-muted text-muted-foreground'
                }
              `}
              title={activity ? `${activity.taskCount ?? 0} tasks` : 'No activity'}
            >
              {format(day, 'd')}
            </div>
            {activity?.taskCount ? (
              <span className="text-xs text-muted-foreground">{activity.taskCount}</span>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

export default WeeklyGoalCalendar
