import { z } from 'zod'

export const createGoalSchema = z
  .object({
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional(),
    type: z.enum(['DAILY', 'WEEKLY']),
    startDate: z.coerce.date(),
    targetDate: z.coerce.date().optional(),
    isRecurring: z.boolean().optional().default(false),
    habitIcon: z.string().optional(),
    track: z.enum(['FITNESS', 'PRODUCTIVITY']).optional().default('PRODUCTIVITY'),
  })
  .superRefine((data, ctx) => {
    if (!data.isRecurring && !data.targetDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'targetDate is required for non-recurring goals', path: ['targetDate'] })
    }
  })

export const updateGoalSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'FAILED', 'ARCHIVED']).optional(),
  habitIcon: z.string().optional(),
  track: z.enum(['FITNESS', 'PRODUCTIVITY']).optional(),
})

export const linkTaskSchema = z.object({
  taskId: z.string().min(1),
})

export const goalQuerySchema = z.object({
  type: z.enum(['DAILY', 'WEEKLY']).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'FAILED', 'ARCHIVED']).optional(),
})
