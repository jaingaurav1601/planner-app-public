export interface Reminder {
  id: string
  taskId: string
  remindAt: string
  sent: boolean
  sentAt?: string
  createdAt: string
}
