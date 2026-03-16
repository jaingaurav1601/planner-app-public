import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { Reminder } from '@/types/reminder.types'

export const remindersService = {
  getReminders: async (taskId?: string) => {
    const { data } = await api.get<ApiResponse<{ reminders: Reminder[] }>>('/api/reminders', {
      params: taskId ? { taskId } : undefined,
    })
    return data.data
  },

  createReminder: async (taskId: string, remindAt: string) => {
    const { data } = await api.post<ApiResponse<{ reminder: Reminder }>>('/api/reminders', { taskId, remindAt })
    return data.data
  },

  deleteReminder: async (id: string) => {
    await api.delete(`/api/reminders/${id}`)
  },
}
