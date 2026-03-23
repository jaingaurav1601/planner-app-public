import { Router, Request, Response } from 'express'
import { timingSafeEqual } from 'crypto'
import { processNightlyStreaks, generateHabitTasks, cleanupOldHabitTasks } from '../streaks/streaks.service'
import { generateDailyDoses, notifyDueDoses } from '../medicines/medicines.service'
import { processDueReminders } from '../reminders/reminders.service'
import { awardXP } from '../gamification/gamification.service'
import { startOfDay, endOfDay } from 'date-fns'
import { prisma } from '../../config/database'
import { logger } from '../../utils/logger'

const cronRouter = Router()

function verifyCronSecret(req: Request, res: Response): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    // CRON_SECRET must be set in all environments
    res.status(500).json({ error: 'CRON_SECRET not configured' })
    return false
  }
  const auth = req.headers['authorization'] ?? ''
  const expected = `Bearer ${secret}`
  // Constant-time comparison to prevent timing attacks
  const authBuf = Buffer.alloc(expected.length, 0)
  authBuf.write(auth)
  const expectedBuf = Buffer.from(expected)
  if (authBuf.length !== expectedBuf.length || !timingSafeEqual(authBuf, expectedBuf)) {
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }
  return true
}

cronRouter.get('/update-streaks', async (req: Request, res: Response) => {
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

cronRouter.get('/medicines/generate', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await generateDailyDoses()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error generating daily doses', err)
    res.status(500).json({ error: 'Failed' })
  }
})

cronRouter.get('/medicines/notify', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await notifyDueDoses()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error notifying due doses', err)
    res.status(500).json({ error: 'Failed' })
  }
})

cronRouter.get('/check-perfect-days', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    const today = startOfDay(new Date())
    const todayEnd = endOfDay(new Date())

    // Find all users who had at least one task today
    const usersWithTasks = await prisma.task.groupBy({
      by: ['userId'],
      where: {
        scheduledAt: { gte: today, lte: todayEnd },
        status: { not: 'CANCELLED' },
      },
    })

    for (const { userId } of usersWithTasks) {
      // Check if all non-cancelled tasks for today are DONE
      const [total, done] = await Promise.all([
        prisma.task.count({
          where: { userId, scheduledAt: { gte: today, lte: todayEnd }, status: { not: 'CANCELLED' } },
        }),
        prisma.task.count({
          where: { userId, scheduledAt: { gte: today, lte: todayEnd }, status: 'DONE' },
        }),
      ])

      if (total > 0 && total === done) {
        // Check idempotency — don't award twice for same day
        const alreadyAwarded = await prisma.xPLog.findFirst({
          where: {
            userId,
            reason: 'PERFECT_DAY',
            createdAt: { gte: today, lte: todayEnd },
          },
        })
        if (!alreadyAwarded) {
          await awardXP(userId, 'PRODUCTIVITY', 25, 'PERFECT_DAY')
        }
      }
    }

    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error checking perfect days', err)
    res.status(500).json({ error: 'Failed' })
  }
})

cronRouter.get('/reminders/process', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await processDueReminders()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error processing due reminders', err)
    res.status(500).json({ error: 'Failed' })
  }
})

export default cronRouter
