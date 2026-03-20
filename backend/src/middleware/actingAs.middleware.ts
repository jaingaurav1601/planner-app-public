import { Response, NextFunction } from 'express'
import { prisma } from '../config/database'
import { AppError } from '../utils/errors'
import { AuthenticatedRequest } from './auth.middleware'

/**
 * Applied globally after authMiddleware.
 * When X-Acting-As: <dependentUserId> header is present, validates that the
 * caller has an ACTIVE CaregiverLink for that dependent, then swaps req.user
 * to the dependent's user object. req.originalUser is always the real caller.
 */
export async function actingAsMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const targetUserId = req.headers['x-acting-as'] as string | undefined

  if (!targetUserId) {
    return next()
  }

  const caregiverId = req.originalUser.id

  const link = await prisma.caregiverLink.findFirst({
    where: { caregiverId, dependentId: targetUserId, status: 'ACTIVE' },
  })

  if (!link) {
    throw new AppError('No active caregiver link for this user', 403)
  }

  const dependent = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, name: true, email: true, timezone: true },
  })

  if (!dependent) {
    throw new AppError('Dependent user not found', 404)
  }

  req.user = dependent  // swap — all downstream services see dependent's userId
  next()
}
