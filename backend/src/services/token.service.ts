import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { env } from '../config/env'
import { prisma } from '../config/database'
import { AppError } from '../utils/errors'

export function signAccessToken(userId: string): string {
  return jwt.sign({ userId }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  } as jwt.SignOptions)
}

export function verifyAccessToken(token: string): { userId: string } {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId: string }
  } catch {
    throw new AppError('Invalid or expired access token', 401)
  }
}

export async function createRefreshToken(userId: string): Promise<string> {
  const token = crypto.randomBytes(40).toString('hex')
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
  await prisma.refreshToken.create({ data: { token, userId, expiresAt } })
  return token
}

export async function rotateRefreshToken(
  oldToken: string
): Promise<{ userId: string; refreshToken: string }> {
  const stored = await prisma.refreshToken.findUnique({ where: { token: oldToken } })

  if (!stored || stored.revoked || stored.expiresAt < new Date()) {
    // Reuse detection: if the token exists but is revoked, revoke ALL tokens for this user
    if (stored && stored.revoked) {
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId },
        data: { revoked: true },
      })
    }
    throw new AppError('Invalid or expired refresh token', 401)
  }

  // Revoke the old token and issue a new one (rotation)
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revoked: true },
  })

  const newToken = await createRefreshToken(stored.userId)
  return { userId: stored.userId, refreshToken: newToken }
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { token },
    data: { revoked: true },
  })
}
