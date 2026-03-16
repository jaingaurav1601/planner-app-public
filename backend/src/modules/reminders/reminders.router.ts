import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { validate } from '../../middleware/validate.middleware'
import { list, create, remove } from './reminders.controller'
import { createReminderSchema } from './reminders.schema'

const router = Router()
router.use(asyncHandler(authMiddleware))
router.get('/', asyncHandler(list))
router.post('/', validate(createReminderSchema), asyncHandler(create))
router.delete('/:id', asyncHandler(remove))
export default router
