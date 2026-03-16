import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { validate } from '../../middleware/validate.middleware'
import { list, create, update, remove } from './categories.controller'
import { createCategorySchema, updateCategorySchema } from './categories.schema'

const router = Router()
router.use(asyncHandler(authMiddleware))
router.get('/', asyncHandler(list))
router.post('/', validate(createCategorySchema), asyncHandler(create))
router.patch('/:id', validate(updateCategorySchema), asyncHandler(update))
router.delete('/:id', asyncHandler(remove))
export default router
