import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { AnalyticsSummary } from '@/types/analytics.types'

export const analyticsService = {
  getAnalyticsSummary: async (): Promise<AnalyticsSummary> => {
    const { data } = await api.get<ApiResponse<AnalyticsSummary>>('/api/analytics/summary')
    return data.data
  },
}
