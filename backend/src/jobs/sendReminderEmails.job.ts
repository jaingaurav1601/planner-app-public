import cron from 'node-cron'
import { processDueReminders } from '../modules/reminders/reminders.service'

export function scheduleSendReminderEmailsJob() {
  // Run every minute
  return cron.schedule('* * * * *', async () => {
    try {
      await processDueReminders()
    } catch (err) {
      console.error('[sendReminderEmails] Error:', err)
    }
  })
}
