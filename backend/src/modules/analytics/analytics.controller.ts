import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { AppError } from '../../utils/errors'
import { MS_PER_DAY } from '../../constants/time'
import {
  getSummary,
  getCompletionRate,
  getStreakHistory,
  getGoalCompletion,
  getProductivityByCategory,
  getHabitAnalytics,
} from './analytics.service'

export async function summary(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const data = await getSummary(userId)
  res.json(successResponse(data))
}

export async function completionRate(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { startDate, endDate } = req.query
  if (!startDate || !endDate) throw new AppError('startDate and endDate are required', 400)
  const data = await getCompletionRate(userId, new Date(startDate as string), new Date(endDate as string))
  res.json(successResponse(data))
}

export async function streakHistory(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const days = Math.min(Number(req.query.days) || 30, 365)
  const data = await getStreakHistory(userId, days)
  res.json(successResponse(data))
}

export async function goalCompletion(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { type, startDate, endDate } = req.query
  if (!startDate || !endDate) throw new AppError('startDate and endDate are required', 400)
  const data = await getGoalCompletion(
    userId,
    type as string | undefined,
    new Date(startDate as string),
    new Date(endDate as string)
  )
  res.json(successResponse(data))
}

export async function productivityByCategory(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { startDate, endDate } = req.query
  if (!startDate || !endDate) throw new AppError('startDate and endDate are required', 400)
  const data = await getProductivityByCategory(
    userId,
    new Date(startDate as string),
    new Date(endDate as string)
  )
  res.json(successResponse(data))
}

export async function habitAnalytics(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { goalId, from, to } = req.query as { goalId: string; from: string; to: string }
  if (!goalId) throw new AppError('goalId is required', 400)
  const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * MS_PER_DAY)
  const toDate = to ? new Date(to) : new Date()
  const data = await getHabitAnalytics(userId, goalId, fromDate, toDate)
  res.json(successResponse(data))
}
