import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { getTodayHabits } from './habits.service'

export async function todayHabits(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const habits = await getTodayHabits(userId)
  res.json(successResponse(habits))
}
