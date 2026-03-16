import bcrypt from 'bcryptjs'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import {
  signAccessToken,
  createRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
} from '../../services/token.service'

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  timezone: true,
  emailNotifications: true,
  createdAt: true,
} as const

export async function registerUser(name: string, email: string, password: string) {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) throw new AppError('Email already registered', 409)

  const passwordHash = await bcrypt.hash(password, 12)

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      streak: { create: {} }, // create streak record for the user
    },
    select: SAFE_USER_SELECT,
  })

  const accessToken = signAccessToken(user.id)
  const refreshToken = await createRefreshToken(user.id)

  return { user, accessToken, refreshToken }
}

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...SAFE_USER_SELECT, passwordHash: true },
  })

  if (!user) throw new AppError('Invalid credentials', 401)

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) throw new AppError('Invalid credentials', 401)

  const { passwordHash: _, ...safeUser } = user

  const accessToken = signAccessToken(user.id)
  const refreshToken = await createRefreshToken(user.id)

  return { user: safeUser, accessToken, refreshToken }
}

export async function refreshTokens(oldToken: string) {
  const { userId, refreshToken } = await rotateRefreshToken(oldToken)
  const accessToken = signAccessToken(userId)
  return { accessToken, refreshToken }
}

export async function logoutUser(refreshToken: string) {
  await revokeRefreshToken(refreshToken)
}

export async function getUserById(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT,
  })
  if (!user) throw new AppError('User not found', 404)
  return user
}
