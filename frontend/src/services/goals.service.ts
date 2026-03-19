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

  createGoal: async (data: {
    title: string
    type: string
    startDate: string
    targetDate?: string
    isRecurring?: boolean
    habitIcon?: string
    description?: string
    track?: string
  }) => {
    const { data: res } = await api.post<ApiResponse<{ goal: Goal }>>('/api/goals', data)
    return res.data
  },

  updateGoal: async (id: string, payload: Partial<{ title: string; status: string; targetDate: string }>) => {
    const { data } = await api.patch<ApiResponse<{ goal: Goal }>>(`/api/goals/${id}`, payload)
    return data.data
  },

  deleteGoal: async (id: string) => {
    await api.delete(`/api/goals/${id}`)
  },

  linkTask: async (goalId: string, taskId: string) => {
    const { data } = await api.post<ApiResponse<unknown>>(`/api/goals/${goalId}/tasks`, { taskId })
    return data.data
  },

  unlinkTask: async (goalId: string, taskId: string) => {
    await api.delete(`/api/goals/${goalId}/tasks/${taskId}`)
  },
}
