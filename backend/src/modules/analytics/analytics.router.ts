import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { summary, completionRate, streakHistory, goalCompletion, productivityByCategory, habitAnalytics } from './analytics.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
router.use(asyncHandler(actingAsMiddleware as any))
router.get('/summary', asyncHandler(summary))
router.get('/completion-rate', asyncHandler(completionRate))
router.get('/streak-history', asyncHandler(streakHistory))
router.get('/goal-completion', asyncHandler(goalCompletion))
router.get('/productivity-by-category', asyncHandler(productivityByCategory))
router.get('/habits', asyncHandler(habitAnalytics))
export default router
