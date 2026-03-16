import { z } from 'zod'

export const createReminderSchema = z.object({
  taskId: z.string().min(1),
  remindAt: z.coerce.date(),
})
