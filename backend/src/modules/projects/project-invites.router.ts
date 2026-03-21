import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { acceptInviteHandler } from './projects.controller'

const router = Router()

// All routes require authentication
router.use(asyncHandler(authMiddleware))

// POST /api/project-invites/accept/:token
router.post('/accept/:token', asyncHandler(acceptInviteHandler))

export { router as projectInvitesRouter }
