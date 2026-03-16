import cron from 'node-cron'
import { processNightlyStreaks } from '../modules/streaks/streaks.service'

export function scheduleUpdateStreaksJob() {
  // Run at 00:05 UTC every day
  return cron.schedule('5 0 * * *', async () => {
    console.log('[updateStreaks] Running nightly streak update...')
    try {
      await processNightlyStreaks()
      console.log('[updateStreaks] Done')
    } catch (err) {
      console.error('[updateStreaks] Error:', err)
    }
  })
}
