import { z } from 'zod'

export const inviteSchema = z.object({
  email: z.string().email(),
})
// Note: the accept token comes from req.params (URL), not req.body — no Zod schema needed for it.
