import { Router, Request, Response } from 'express'
import { processNightlyStreaks, generateHabitTasks, cleanupOldHabitTasks } from '../streaks/streaks.service'
import { generateDailyDoses, notifyDueDoses } from '../medicines/medicines.service'
import { logger } from '../../utils/logger'

const cronRouter = Router()

function verifyCronSecret(req: Request, res: Response): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return true // local dev: skip check
  const auth = req.headers['authorization']
  if (auth !== `Bearer ${secret}`) {
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }
  return true
}

cronRouter.post('/update-streaks', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await processNightlyStreaks()       // Phase 1: existing streak logic
    await cleanupOldHabitTasks()        // Phase 3: clean up yesterday's missed tasks
    await generateHabitTasks()          // Phase 2: create today's habit tasks
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error processing update-streaks', err)
    res.status(500).json({ error: 'Failed' })
  }
})

cronRouter.post('/medicines/generate', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await generateDailyDoses()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error generating daily doses', err)
    res.status(500).json({ error: 'Failed' })
  }
})

cronRouter.post('/medicines/notify', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await notifyDueDoses()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error notifying due doses', err)
    res.status(500).json({ error: 'Failed' })
  }
})

export default cronRouter
