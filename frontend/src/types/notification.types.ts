export type NotificationType = 'TASK_REMINDER' | 'STREAK_AT_RISK' | 'GOAL_COMPLETED' | 'STREAK_BROKEN' | 'SYSTEM' | 'MEDICINE_REMINDER'

export interface Notification {
  id: string
  type: NotificationType
  title: string
  body: string
  read: boolean
  taskId?: string
  createdAt: string
}

export interface NotificationsResponse {
  notifications: Notification[]
  unreadCount: number
}
