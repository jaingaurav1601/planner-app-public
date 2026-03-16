export interface AnalyticsSummary {
  totalTasks: number
  completedTasks: number
  currentStreak: number
  activeGoals: number
}

export interface CompletionRateDataPoint {
  date: string
  total: number
  completed: number
  rate: number
}

export interface StreakHistoryDataPoint {
  date: string
  taskCount: number
  hadActivity: boolean
}

export interface GoalCompletionDataPoint {
  name: string
  total: number
  completed: number
}

export interface ProductivityByCategoryDataPoint {
  category: string
  total: number
  completed: number
}
