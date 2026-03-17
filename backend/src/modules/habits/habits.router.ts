import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { todayHabits } from './habits.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))
router.get('/today', asyncHandler(todayHabits))
export default router
