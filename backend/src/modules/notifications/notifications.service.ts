import { prisma } from '../../config/database'
import { NotificationType } from '@prisma/client'
import { AppError } from '../../utils/errors'

/**
 * Creates a notification for the user.
 * @param userId - The recipient user's ID
 * @param type - Notification type (TASK_REMINDER | STREAK_AT_RISK | GOAL_COMPLETED | STREAK_BROKEN | SYSTEM)
 * @param title - Short notification title
 * @param body - Full notification body text
 * @param taskId - Optional task ID to associate with the notification
 * @returns The created Notification record
 */
export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  taskId?: string,
  emailSent?: boolean
) {
  return prisma.notification.create({
    data: { userId, type, title, body, taskId, emailSent: emailSent ?? false },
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

/**
 * Returns notifications for a user, newest first.
 * @param userId - The authenticated user's ID
 * @param filters - Optional filter object. Pass `{ read: false }` for unread only, `{ read: true }` for read only, or omit for all.
 * @returns Object with `notifications` array and `unreadCount`
 */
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

/**
 * Marks a single notification as read.
 * @param id - Notification ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 * @returns The updated Notification record
 */
export async function markNotificationAsRead(id: string, userId: string) {
  const existing = await prisma.notification.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Notification not found', 404)
  return prisma.notification.update({
    where: { id },
    data: { read: true },
    select: NOTIFICATION_SELECT,
  })
}

/**
 * Marks all of the user's notifications as read.
 * @param userId - The authenticated user's ID
 * @returns Number of notifications updated
 */
export async function markAllNotificationsAsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  })
  return result.count
}

/**
 * Deletes a notification.
 * @param id - Notification ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteNotification(id: string, userId: string) {
  const existing = await prisma.notification.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Notification not found', 404)
  await prisma.notification.delete({ where: { id } })
}
