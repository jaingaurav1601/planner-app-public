import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { validate } from '../../middleware/validate.middleware'
import { listTasks, listTodayTasks, getTask, create, update, remove, complete } from './tasks.controller'
import { createTaskSchema, updateTaskSchema } from './tasks.schema'

const router = Router()

// All task routes require authentication
router.use(asyncHandler(authMiddleware))

router.get('/today', asyncHandler(listTodayTasks))
router.get('/', asyncHandler(listTasks))
router.get('/:id', asyncHandler(getTask))
router.post('/', validate(createTaskSchema), asyncHandler(create))
router.patch('/:id/complete', asyncHandler(complete))
router.patch('/:id', validate(updateTaskSchema), asyncHandler(update))
router.delete('/:id', asyncHandler(remove))

export default router
