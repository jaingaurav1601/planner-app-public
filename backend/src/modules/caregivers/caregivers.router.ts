import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { validate } from '../../middleware/validate.middleware'
import { inviteSchema } from './caregivers.schema'
import {
  inviteHandler,
  acceptHandler,
  getLinksHandler,
  revokeLinkHandler,
} from './caregivers.controller'

const router = Router()

// All routes require JWT auth. actingAs middleware also applied so originalUser is set.
router.use(asyncHandler(authMiddleware))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
router.use(asyncHandler(actingAsMiddleware as any))

router.post('/invite', validate(inviteSchema), asyncHandler(inviteHandler))
router.post('/accept/:token', asyncHandler(acceptHandler))
router.get('/links', asyncHandler(getLinksHandler))
router.delete('/links/:linkId', asyncHandler(revokeLinkHandler))

export { router as caregiversRouter }
