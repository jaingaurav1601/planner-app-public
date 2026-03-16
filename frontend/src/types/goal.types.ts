export type GoalType = 'DAILY' | 'WEEKLY'
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'FAILED' | 'ARCHIVED'

export interface Goal {
  id: string
  title: string
  description?: string
  type: GoalType
  status: GoalStatus
  startDate: string
  targetDate: string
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
