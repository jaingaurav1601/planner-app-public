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

/**
 * Sends a caregiver invite email to the dependent.
 * @param to - Invited email address
 * @param caregiverName - Name of the person sending the invite
 * @param token - Invite token for the accept link
 * @returns true if sent, false if failed
 */
export async function sendCaregiverInviteEmail(
  to: string,
  caregiverName: string,
  token: string
): Promise<boolean> {
  const frontendUrl = process.env.FRONTEND_URL?.split(',')[0]?.trim() || 'http://localhost:3000'
  const acceptUrl = `${frontendUrl}/caregivers/accept/${token}`
  const registerUrl = `${frontendUrl}/register?invite=${token}`

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `${esc(caregiverName)} invited you to link accounts on Planner`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="margin-bottom:8px">You've been invited</h2>
        <p style="color:#555">${esc(caregiverName)} wants to help manage your Planner account.</p>
        <p style="color:#555">This link expires in 72 hours.</p>
        <a href="${acceptUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px">Accept invite</a>
        <p style="color:#888;font-size:13px">Don't have an account yet?
          <a href="${registerUrl}" style="color:#6366f1">Sign up and accept</a>
        </p>
        <p style="color:#aaa;font-size:12px">If you didn't expect this, you can ignore this email.</p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send caregiver invite email', error)
    return false
  }
  return true
}

/**
 * Sends a project invite email. Transactional — not subject to the daily cap.
 */
export async function sendProjectInviteEmail(
  to: string,
  inviterName: string,
  projectName: string,
  role: string,
  token: string
): Promise<boolean> {
  const frontendUrl = process.env.FRONTEND_URL?.split(',')[0]?.trim() || 'http://localhost:3000'
  const acceptUrl = `${frontendUrl}/project-invite/accept/${token}`
  const registerUrl = `${frontendUrl}/register?projectInvite=${token}`

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `${esc(inviterName)} invited you to join "${esc(projectName)}" on Planner`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="margin-bottom:8px">Project invitation</h2>
        <p style="color:#555">${esc(inviterName)} invited you to join <strong>${esc(projectName)}</strong> as a ${esc(role.toLowerCase())}.</p>
        <p style="color:#555">This link expires in 72 hours.</p>
        <a href="${acceptUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px">Accept invite</a>
        <p style="color:#888;font-size:13px">Don't have an account?
          <a href="${registerUrl}" style="color:#6366f1">Sign up and join</a>
        </p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send project invite email', error)
    return false
  }
  return true
}
