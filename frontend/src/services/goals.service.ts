import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { Goal, GoalWithProgress } from '@/types/goal.types'

export const goalsService = {
  getGoals: async (params?: Record<string, string>) => {
    const { data } = await api.get<ApiResponse<{ goals: Goal[] }>>('/api/goals', { params })
    return data.data
  },

  getTodayGoal: async (): Promise<GoalWithProgress> => {
    const { data } = await api.get<ApiResponse<GoalWithProgress>>('/api/goals/today')
    return data.data
  },

  getThisWeekGoal: async (): Promise<GoalWithProgress> => {
    const { data } = await api.get<ApiResponse<GoalWithProgress>>('/api/goals/this-week')
    return data.data
  },
}
