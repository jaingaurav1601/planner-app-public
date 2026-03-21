import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { Streak } from '@/types/streak.types'

export const streaksService = {
  getStreaks: async (): Promise<Streak> => {
    const { data } = await api.get<ApiResponse<{ streak: Streak }>>('/api/streaks')
    return data.data.streak
  },
  applyFreeze: async (): Promise<void> => {
    await api.post('/api/streaks/freeze')
  },
}
