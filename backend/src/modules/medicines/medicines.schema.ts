import { z } from 'zod'

export const createMedicineSchema = z.object({
  name: z.string().min(1).max(100),
  dosage: z.string().max(50).optional(),
  times: z
    .array(z.string().regex(/^\d{2}:\d{2}$/, 'Time must be in HH:mm format'))
    .min(1, 'At least one time is required')
    .max(4, 'Maximum 4 dose times allowed'),
})

export const updateMedicineSchema = createMedicineSchema.partial().extend({
  active: z.boolean().optional(),
})

export const logDoseSchema = z.object({
  status: z.enum(['TAKEN', 'SKIPPED']),
})

export const historyQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional().default(30),
})
