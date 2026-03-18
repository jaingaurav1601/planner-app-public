import nodemailer from 'nodemailer'
import { env } from '../config/env'
import { logger } from '../utils/logger'

function createTransporter() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    // Return a test/preview transporter when SMTP is not configured
    return nodemailer.createTransport({
      host: 'localhost',
      port: 1025,
      ignoreTLS: true,
    })
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT || 587,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  })
}

const transporter = createTransporter()

export async function sendReminderEmail(to: string, taskTitle: string, remindAt: Date) {
  const formattedTime = remindAt.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #6366f1;">⏰ Task Reminder</h2>
      <p>This is a reminder for your task:</p>
      <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <strong style="font-size: 18px;">${taskTitle}</strong>
      </div>
      <p style="color: #6b7280;">Scheduled for: <strong>${formattedTime}</strong></p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
      <p style="color: #9ca3af; font-size: 14px;">Planner App — Your daily task companion</p>
    </div>
  `

  try {
    await transporter.sendMail({
      from: env.SMTP_FROM || 'Planner App <noreply@planner.app>',
      to,
      subject: `⏰ Reminder: ${taskTitle}`,
      html,
    })
    return true
  } catch (err) {
    logger.error('email', 'Failed to send reminder email', err)
    return false
  }
}
