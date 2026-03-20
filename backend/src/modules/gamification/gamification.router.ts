import { Router } from 'express'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { asyncHandler } from '../../utils/asyncHandler'
import { profile, weeklyComparison, xpHistory } from './gamification.controller'

const gamificationRouter = Router()

gamificationRouter.use(asyncHandler(authMiddleware))
gamificationRouter.use(asyncHandler(actingAsMiddleware as any))

gamificationRouter.get('/profile', asyncHandler(profile))
gamificationRouter.get('/weekly-comparison', asyncHandler(weeklyComparison))
gamificationRouter.get('/xp-history', asyncHandler(xpHistory))

export default gamificationRouter
