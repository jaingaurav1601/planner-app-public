import { scheduleUpdateStreaksJob } from './updateStreaks.job'
import { scheduleSendReminderEmailsJob } from './sendReminderEmails.job'

export function startScheduler() {
  scheduleUpdateStreaksJob()
  scheduleSendReminderEmailsJob()
  console.log('[scheduler] All jobs scheduled')
}
