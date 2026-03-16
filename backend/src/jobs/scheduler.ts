import { scheduleUpdateStreaksJob } from './updateStreaks.job'

export function startScheduler() {
  scheduleUpdateStreaksJob()
  console.log('[scheduler] All jobs scheduled')
}
