import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken } from '../services/token.service'
import { prisma } from '../config/database'
import { AppError } from '../utils/errors'

export interface AuthenticatedRequest extends Request {
  user: {
    id: string
    name: string
    email: string
    timezone: string
  }
  /** Set by actingAs middleware — always the real logged-in user, even when acting as a dependent. */
  originalUser: {
    id: string
    name: string
    email: string
    timezone: string
  }
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    throw new AppError('No authentication token provided', 401)
  }

  const token = header.slice(7)
  const { userId } = verifyAccessToken(token)

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, timezone: true },
  })

  if (!user) throw new AppError('User not found', 401)

  ;(req as AuthenticatedRequest).user = user
  ;(req as AuthenticatedRequest).originalUser = user
  next()
}
