export type GoalType = 'DAILY' | 'WEEKLY'
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'FAILED' | 'ARCHIVED'

export interface Goal {
  id: string
  title: string
  description?: string
  type: GoalType
  status: GoalStatus
  startDate: string
  targetDate: string | null  // null for recurring goals
  isRecurring: boolean
  habitIcon: string | null
  track?: 'FITNESS' | 'PRODUCTIVITY'
  createdAt: string
  updatedAt: string
}

export interface GoalProgress {
  total: number
  done: number
  percentage: number
}

export interface GoalWithProgress {
  goal: Goal | null
  progress: GoalProgress
}

export interface TodayHabit {
  taskId: string
  title: string
  status: string
  habitIcon: string | null
  goalId: string | null
  habitStreak: number
  isCompleted: boolean
}
