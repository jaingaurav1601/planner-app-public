import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { list, markRead, markAllRead, remove } from './notifications.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
router.use(asyncHandler(actingAsMiddleware as any))

router.get('/', asyncHandler(list))
router.patch('/read-all', asyncHandler(markAllRead))   // MUST be before /:id/read
router.patch('/:id/read', asyncHandler(markRead))
router.delete('/:id', asyncHandler(remove))

export default router
