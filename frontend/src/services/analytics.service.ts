import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { AnalyticsSummary } from '@/types/analytics.types'

export const analyticsService = {
  getAnalyticsSummary: async (): Promise<AnalyticsSummary> => {
    const { data } = await api.get<ApiResponse<AnalyticsSummary>>('/api/analytics/summary')
    return data.data
  },

  getCompletionRate: async (params: { startDate: string; endDate: string }) => {
    const { data } = await api.get('/api/analytics/completion-rate', { params })
    return data.data
  },

  getStreakHistory: async (days = 30) => {
    const { data } = await api.get('/api/analytics/streak-history', { params: { days } })
    return data.data
  },

  getGoalCompletion: async (params?: { type?: string; startDate?: string; endDate?: string }) => {
    const { data } = await api.get('/api/analytics/goal-completion', { params })
    return data.data
  },

  getProductivityByCategory: async () => {
    const { data } = await api.get('/api/analytics/productivity-by-category')
    return data.data
  },
}
