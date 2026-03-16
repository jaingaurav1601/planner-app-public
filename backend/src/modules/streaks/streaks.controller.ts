import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { getStreak, applyStreakFreeze } from './streaks.service'

export async function getStreakHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const streak = await getStreak(userId)
  res.json(successResponse({ streak }))
}

export async function freezeStreak(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const streak = await applyStreakFreeze(userId)
  res.json(successResponse({ streak }, 'Streak freeze applied'))
}
