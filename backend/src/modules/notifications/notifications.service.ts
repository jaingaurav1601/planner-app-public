import { prisma } from '../../config/database'
import { NotificationType } from '@prisma/client'

export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  taskId?: string
) {
  return prisma.notification.create({
    data: { userId, type, title, body, taskId },
    select: { id: true, type: true, title: true, body: true, read: true, createdAt: true },
  })
}
