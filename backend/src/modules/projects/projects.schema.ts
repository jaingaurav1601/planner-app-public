import { z } from 'zod'

// POST /api/projects
export const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional().nullable(),
})

// PATCH /api/projects/:id
export const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
})

// POST /api/projects/:id/invite
export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['MEMBER', 'VIEWER']), // cannot invite as OWNER
})

// PATCH /api/projects/:id/members/:memberId
export const updateMemberRoleSchema = z.object({
  role: z.enum(['MEMBER', 'VIEWER']), // cannot update to OWNER
})

export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>
