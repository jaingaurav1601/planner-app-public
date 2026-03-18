import { Resend } from 'resend'
import { prisma } from '../config/database'
import { logger } from '../utils/logger'
import { env } from '../config/env'

const resend = new Resend(env.RESEND_API_KEY)
const FROM = env.RESEND_FROM_EMAIL
const DAILY_EMAIL_CAP = 3

/** Escapes HTML special chars to prevent injection in email content. */
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Returns the count of emails sent to a user today (UTC day boundary).
 * Counts Notification records with emailSent=true — covers all email types (task + medicine).
 */
export async function getEmailsSentToday(userId: string): Promise<number> {
  const now = new Date()
  const startUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const endUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999))
  return prisma.notification.count({
    where: {
      userId,
      emailSent: true,
      createdAt: { gte: startUTC, lte: endUTC },
    },
  })
}

/**
 * Sends a task reminder email via Resend.
 * @param userId - Used to check daily email cap
 * @param to - Recipient email address
 * @param taskTitle - Task title to display
 * @param remindAt - Scheduled reminder time
 * @returns true if email was sent, false if capped or failed
 */
export async function sendReminderEmail(
  userId: string,
  to: string,
  taskTitle: string,
  remindAt: Date
): Promise<boolean> {
  if ((await getEmailsSentToday(userId)) >= DAILY_EMAIL_CAP) return false

  const formattedTime = remindAt.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `⏰ Reminder: ${esc(taskTitle)}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #6366f1;">⏰ Task Reminder</h2>
        <p>This is a reminder for your task:</p>
        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <strong style="font-size: 18px;">${esc(taskTitle)}</strong>
        </div>
        <p style="color: #6b7280;">Scheduled for: <strong>${formattedTime}</strong></p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 14px;">Planner App — Your daily companion</p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send reminder email', error)
    return false
  }
  return true
}

/**
 * Sends a grouped medicine reminder email listing all due medicines.
 * @param userId - Used to check daily email cap
 * @param to - Recipient email address
 * @param medicines - Array of due medicines to list
 * @returns true if email was sent, false if capped or failed
 */
export async function sendMedicineReminderEmail(
  userId: string,
  to: string,
  medicines: Array<{ name: string; dosage: string | null }>
): Promise<boolean> {
  if ((await getEmailsSentToday(userId)) >= DAILY_EMAIL_CAP) return false

  const lines = medicines
    .map((m) => `<li><strong>${esc(m.name)}</strong>${m.dosage ? ` — ${esc(m.dosage)}` : ''}</li>`)
    .join('')

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `💊 Medicine Reminder`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #6366f1;">💊 Time to take your medicine</h2>
        <p>The following doses are due now:</p>
        <ul style="background: #f3f4f6; padding: 16px 16px 16px 32px; border-radius: 8px; margin: 16px 0;">
          ${lines}
        </ul>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 14px;">Planner App — Your daily companion</p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send medicine reminder email', error)
    return false
  }
  return true
}
