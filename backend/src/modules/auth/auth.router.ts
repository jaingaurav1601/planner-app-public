import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { asyncHandler } from '../../utils/asyncHandler'
import { validate } from '../../middleware/validate.middleware'
import { authMiddleware } from '../../middleware/auth.middleware'
import { register, login, refresh, logout, getMe } from './auth.controller'
import { registerSchema, loginSchema } from './auth.schema'

const router = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
  skip: () => process.env.NODE_ENV === 'test',
})

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
  skip: () => process.env.NODE_ENV === 'test',
})

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(register))
router.post('/login', authLimiter, validate(loginSchema), asyncHandler(login))
router.post('/refresh', refreshLimiter, asyncHandler(refresh))
router.post('/logout', asyncHandler(authMiddleware), asyncHandler(logout))
router.get('/me', asyncHandler(authMiddleware), asyncHandler(getMe))

export default router
