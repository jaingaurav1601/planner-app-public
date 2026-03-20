import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { validate } from '../../middleware/validate.middleware'
import { createMedicineSchema, updateMedicineSchema, logDoseSchema, historyQuerySchema } from './medicines.schema'
import { list, create, update, remove, todayDoses, logDoseHandler, history } from './medicines.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
router.use(asyncHandler(actingAsMiddleware as any))

// IMPORTANT: static routes before parameterized routes to avoid Express matching "doses" as :id
router.get('/doses/today', asyncHandler(todayDoses))
router.patch('/doses/:id', validate(logDoseSchema), asyncHandler(logDoseHandler))

router.get('/', asyncHandler(list))
router.post('/', validate(createMedicineSchema), asyncHandler(create))
router.patch('/:id', validate(updateMedicineSchema), asyncHandler(update))
router.delete('/:id', asyncHandler(remove))
router.get('/:id/history', validate(historyQuerySchema, 'query'), asyncHandler(history))

export default router
