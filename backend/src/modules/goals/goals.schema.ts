import { z } from 'zod'

export const createGoalSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  type: z.enum(['DAILY', 'WEEKLY']),
  startDate: z.coerce.date(),
  targetDate: z.coerce.date(),
})

export const updateGoalSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'FAILED', 'ARCHIVED']).optional(),
})

export const linkTaskSchema = z.object({
  taskId: z.string().min(1),
})

export const goalQuerySchema = z.object({
  type: z.enum(['DAILY', 'WEEKLY']).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'FAILED', 'ARCHIVED']).optional(),
})
