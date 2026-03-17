import { Router, Request, Response } from 'express'
import { processNightlyStreaks } from '../streaks/streaks.service'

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
    await processNightlyStreaks()
    res.json({ ok: true })
  } catch (err) {
    console.error('[cron/update-streaks] Error:', err)
    res.status(500).json({ error: 'Failed' })
  }
})

export default cronRouter
