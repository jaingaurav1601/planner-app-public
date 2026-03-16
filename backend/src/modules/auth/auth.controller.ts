import { Request, Response } from 'express'
import { registerUser, loginUser, refreshTokens, logoutUser } from './auth.service'
import { successResponse } from '../../utils/apiResponse'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'

export async function register(req: Request, res: Response): Promise<void> {
  const { name, email, password } = req.body
  const data = await registerUser(name, email, password)
  res.status(201).json(successResponse(data))
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body
  const data = await loginUser(email, password)
  res.json(successResponse(data))
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body
  if (!refreshToken) {
    res.status(400).json({ success: false, message: 'refreshToken is required' })
    return
  }
  const data = await refreshTokens(refreshToken)
  res.json(successResponse(data))
}

export async function logout(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body
  if (refreshToken) {
    await logoutUser(refreshToken)
  }
  res.json(successResponse(null, 'Logged out successfully'))
}

export async function getMe(req: Request, res: Response): Promise<void> {
  const user = (req as AuthenticatedRequest).user
  res.json(successResponse({ user }))
}
