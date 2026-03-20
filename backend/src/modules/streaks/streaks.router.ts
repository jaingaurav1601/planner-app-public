import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { getStreakHandler, freezeStreak } from './streaks.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))
router.use(asyncHandler(actingAsMiddleware as any))
router.get('/', asyncHandler(getStreakHandler))
router.post('/freeze', asyncHandler(freezeStreak))
export default router
