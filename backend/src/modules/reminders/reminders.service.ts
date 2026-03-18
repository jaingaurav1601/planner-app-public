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

export async function getReminders(userId: string, taskId?: string) {
  return prisma.reminder.findMany({
    where: { userId, ...(taskId ? { taskId } : {}) },
    select: REMINDER_SELECT,
    orderBy: { remindAt: 'asc' },
  })
}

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

export async function deleteReminder(id: string, userId: string) {
  const existing = await prisma.reminder.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Reminder not found', 404)
  await prisma.reminder.delete({ where: { id } })
}

/**
 * Called by the cron job every minute.
 * Finds all unsent reminders that are due and sends emails.
 */
export async function processDueReminders(): Promise<void> {
  const dueReminders = await prisma.reminder.findMany({
    where: { sent: false, remindAt: { lte: new Date() } },
    include: {
      user: { select: { email: true, name: true } },
      task: { select: { title: true } },
    },
  })

  for (const reminder of dueReminders) {
    try {
      await sendReminderEmail(reminder.user.email, reminder.task.title, reminder.remindAt)

      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { sent: true, sentAt: new Date() },
      })

      await createNotification(
        reminder.userId,
        'TASK_REMINDER',
        `Reminder: ${reminder.task.title}`,
        `Your task "${reminder.task.title}" reminder has been sent.`,
        reminder.taskId
      )
    } catch (err) {
      logger.error('reminders', `Failed to process reminder ${reminder.id}`, err)
    }
  }
}
