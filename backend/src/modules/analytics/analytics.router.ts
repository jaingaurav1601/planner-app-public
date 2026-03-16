import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { summary, completionRate, streakHistory, goalCompletion, productivityByCategory } from './analytics.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))
router.get('/summary', asyncHandler(summary))
router.get('/completion-rate', asyncHandler(completionRate))
router.get('/streak-history', asyncHandler(streakHistory))
router.get('/goal-completion', asyncHandler(goalCompletion))
router.get('/productivity-by-category', asyncHandler(productivityByCategory))
export default router
