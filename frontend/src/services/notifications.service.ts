import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { Notification, NotificationsResponse } from '@/types/notification.types'

export const notificationsService = {
  getNotifications: async (params?: { read?: boolean }) => {
    const { data } = await api.get<ApiResponse<NotificationsResponse>>('/api/notifications', { params })
    return data.data
  },

  markRead: async (id: string) => {
    await api.patch(`/api/notifications/${id}/read`)
  },

  markAllRead: async () => {
    await api.patch('/api/notifications/read-all')
  },

  deleteNotification: async (id: string) => {
    await api.delete(`/api/notifications/${id}`)
  },
}
