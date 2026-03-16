import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface StreakWidgetProps {
  currentStreak: number
  longestStreak: number
  freezesAvailable: number
}

export function StreakWidget({ currentStreak, longestStreak, freezesAvailable }: StreakWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span>🔥</span>
          <span>Streak</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2">
          <span className="text-4xl font-bold">{currentStreak}</span>
          <span className="text-muted-foreground">days</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Longest</p>
            <p className="font-semibold"><span>{longestStreak}</span> days</p>
          </div>
          <div>
            <p className="text-muted-foreground">Freezes</p>
            <p className="font-semibold"><span>{freezesAvailable}</span> left</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default StreakWidget
