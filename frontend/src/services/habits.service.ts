import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { TodayHabit } from '@/types/goal.types'

export const habitsService = {
  getTodayHabits: async (): Promise<TodayHabit[]> => {
    const { data } = await api.get<ApiResponse<TodayHabit[]>>('/api/habits/today')
    return data.data
  },
}
