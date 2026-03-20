import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type {
  AnalyticsSummary,
  CompletionRateDataPoint,
  StreakHistoryDataPoint,
  GoalCompletionDataPoint,
  ProductivityByCategoryDataPoint,
} from '@/types/analytics.types'

export const analyticsService = {
  getAnalyticsSummary: async (): Promise<AnalyticsSummary> => {
    const { data } = await api.get<ApiResponse<AnalyticsSummary>>('/api/analytics/summary')
    return data.data
  },

  getCompletionRate: async (params: {
    startDate: string
    endDate: string
  }): Promise<CompletionRateDataPoint[]> => {
    const { data } = await api.get<ApiResponse<{ data: CompletionRateDataPoint[] }>>(
      '/api/analytics/completion-rate',
      { params }
    )
    return data.data.data
  },

  getStreakHistory: async (days = 30): Promise<StreakHistoryDataPoint[]> => {
    const { data } = await api.get<ApiResponse<{ data: StreakHistoryDataPoint[] }>>(
      '/api/analytics/streak-history',
      { params: { days } }
    )
    return data.data.data
  },

  getGoalCompletion: async (params?: {
    type?: string
    startDate?: string
    endDate?: string
  }): Promise<GoalCompletionDataPoint[]> => {
    const { data } = await api.get<ApiResponse<{ data: Array<GoalCompletionDataPoint & { label?: string; title?: string }> }>>(
      '/api/analytics/goal-completion',
      { params }
    )
    return data.data.data.map((item) => ({
      ...item,
      name: item.name ?? item.title ?? item.label ?? 'Goal',
    }))
  },

  getProductivityByCategory: async (params?: { startDate?: string; endDate?: string }): Promise<ProductivityByCategoryDataPoint[]> => {
    const { data } = await api.get<ApiResponse<{ data: ProductivityByCategoryDataPoint[] }>>(
      '/api/analytics/productivity-by-category',
      { params }
    )
    return data.data.data
  },

  getHabitAnalytics: async (goalId: string, from: string, to: string) => {
    const { data } = await api.get<ApiResponse<{ currentStreak: number; logs: { date: string; missed: boolean }[] }>>(
      `/api/analytics/habits?goalId=${goalId}&from=${from}&to=${to}`
    )
    return data.data
  },
}
