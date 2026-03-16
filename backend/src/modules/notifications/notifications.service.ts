import { prisma } from '../../config/database'
import { NotificationType } from '@prisma/client'
import { AppError } from '../../utils/errors'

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

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  title: true,
  body: true,
  read: true,
  taskId: true,
  createdAt: true,
} as const

export async function getNotifications(
  userId: string,
  filters: { read?: boolean } = {}
) {
  const where: any = { userId }
  if (filters.read !== undefined) where.read = filters.read

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      select: NOTIFICATION_SELECT,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.notification.count({ where: { userId, read: false } }),
  ])

  return { notifications, unreadCount }
}

export async function markNotificationAsRead(id: string, userId: string) {
  const existing = await prisma.notification.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Notification not found', 404)
  return prisma.notification.update({
    where: { id },
    data: { read: true },
    select: NOTIFICATION_SELECT,
  })
}

export async function markAllNotificationsAsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  })
  return result.count
}

export async function deleteNotification(id: string, userId: string) {
  const existing = await prisma.notification.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Notification not found', 404)
  await prisma.notification.delete({ where: { id } })
}
