import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { getProfile, getWeeklyComparison } from './gamification.service'
import { prisma } from '../../config/database'

export async function profile(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const data = await getProfile(userId)
  res.json(successResponse(data))
}

export async function weeklyComparison(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const data = await getWeeklyComparison(userId)
  res.json(successResponse(data))
}

export async function xpHistory(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const limit = Math.min(Number(req.query['limit'] ?? 20), 100)
  const xpLogs = await prisma.xPLog.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  res.json(successResponse({ xpLogs }))
}
