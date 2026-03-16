import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { validate } from '../../middleware/validate.middleware'
import { authMiddleware } from '../../middleware/auth.middleware'
import { register, login, refresh, logout, getMe } from './auth.controller'
import { registerSchema, loginSchema } from './auth.schema'

const router = Router()

router.post('/register', validate(registerSchema), asyncHandler(register))
router.post('/login', validate(loginSchema), asyncHandler(login))
router.post('/refresh', asyncHandler(refresh))
router.post('/logout', asyncHandler(authMiddleware), asyncHandler(logout))
router.get('/me', asyncHandler(authMiddleware), asyncHandler(getMe))

export default router
