import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { validate } from '../../middleware/validate.middleware'
import { list, today, thisWeek, getOne, create, update, remove, linkTask, unlinkTask } from './goals.controller'
import { createGoalSchema, updateGoalSchema, linkTaskSchema } from './goals.schema'

const router = Router()
router.use(asyncHandler(authMiddleware))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
router.use(asyncHandler(actingAsMiddleware as any))

// Specific routes before parameterized
router.get('/today', asyncHandler(today))
router.get('/this-week', asyncHandler(thisWeek))
router.get('/', asyncHandler(list))
router.get('/:id', asyncHandler(getOne))
router.post('/', validate(createGoalSchema), asyncHandler(create))
router.patch('/:id', validate(updateGoalSchema), asyncHandler(update))
router.delete('/:id', asyncHandler(remove))
router.post('/:id/tasks', validate(linkTaskSchema), asyncHandler(linkTask))
router.delete('/:id/tasks/:taskId', asyncHandler(unlinkTask))

export default router
