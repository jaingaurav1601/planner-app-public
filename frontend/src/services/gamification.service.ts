import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { GamificationProfile, WeeklyComparison, XPLog } from '@/types/gamification.types'

export const gamificationService = {
  getProfile: async (): Promise<GamificationProfile> => {
    const { data } = await api.get<ApiResponse<GamificationProfile>>('/api/gamification/profile')
    return data.data
  },

  getWeeklyComparison: async (): Promise<WeeklyComparison> => {
    const { data } = await api.get<ApiResponse<WeeklyComparison>>('/api/gamification/weekly-comparison')
    return data.data
  },

  getXPHistory: async (limit = 20): Promise<{ xpLogs: XPLog[] }> => {
    const { data } = await api.get<ApiResponse<{ xpLogs: XPLog[] }>>(`/api/gamification/xp-history?limit=${limit}`)
    return data.data
  },
}
