import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { sendReminderEmail } from '../../services/email.service'
import { createNotification } from '../notifications/notifications.service'
import { logger } from '../../utils/logger'

const REMINDER_SELECT = {
  id: true,
  taskId: true,
  userId: true,
  remindAt: true,
  sent: true,
  sentAt: true,
  createdAt: true,
} as const

/**
 * Returns reminders for a user, optionally filtered by task.
 * @param userId - The authenticated user's ID
 * @param taskId - Optional task ID to filter by
 * @returns Array of Reminder records
 */
export async function getReminders(userId: string, taskId?: string) {
  return prisma.reminder.findMany({
    where: { userId, ...(taskId ? { taskId } : {}) },
    select: REMINDER_SELECT,
    orderBy: { remindAt: 'asc' },
  })
}

/**
 * Creates a reminder for a task at a specific time.
 * @param userId - The authenticated user's ID
 * @param taskId - The task to remind about
 * @param remindAt - Date/time for the reminder
 * @throws AppError 404 if task not found
 * @throws AppError 400 if remindAt is in the past
 * @returns The created Reminder record
 */
export async function createReminder(userId: string, taskId: string, remindAt: Date) {
  // Validate task belongs to user
  const task = await prisma.task.findFirst({ where: { id: taskId, userId } })
  if (!task) throw new AppError('Task not found', 404)

  // Reject past dates
  if (remindAt <= new Date()) {
    throw new AppError('Reminder time must be in the future', 400)
  }

  return prisma.reminder.create({
    data: { taskId, userId, remindAt },
    select: REMINDER_SELECT,
  })
}

/**
 * Deletes a reminder.
 * @param id - Reminder ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteReminder(id: string, userId: string) {
  const existing = await prisma.reminder.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Reminder not found', 404)
  await prisma.reminder.delete({ where: { id } })
}

/**
 * Cron job — finds all unsent reminders due at or before now, sends a reminder email, then
 * marks each reminder as sent (sent=true, sentAt=now) and creates a TASK_REMINDER notification.
 */
export async function processDueReminders(): Promise<void> {
  const dueReminders = await prisma.reminder.findMany({
    where: { sent: false, remindAt: { lte: new Date() } },
    include: {
      user: { select: { id: true, email: true, name: true, emailNotifications: true } },
      task: { select: { title: true } },
    },
  })

  for (const reminder of dueReminders) {
    try {
      const emailSent = reminder.user.emailNotifications
        ? await sendReminderEmail(reminder.userId, reminder.user.email, reminder.task.title, reminder.remindAt)
        : false

      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { sent: true, sentAt: new Date() },
      })

      await createNotification(
        reminder.userId,
        'TASK_REMINDER',
        `Reminder: ${reminder.task.title}`,
        `Your task "${reminder.task.title}" reminder has been sent.`,
        reminder.taskId,
        emailSent
      )
    } catch (err) {
      logger.error('reminders', `Failed to process reminder ${reminder.id}`, err)
    }
  }
}
