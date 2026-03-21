import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { AppError } from '../../utils/errors'
import { successResponse } from '../../utils/apiResponse'
import * as projectsService from './projects.service'
import type {
  CreateProjectInput,
  UpdateProjectInput,
  InviteMemberInput,
  UpdateMemberRoleInput,
} from './projects.schema'

// POST /api/projects
export async function createProjectHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const input = req.body as CreateProjectInput
  const result = await projectsService.createProject(userId, input)
  res.status(201).json(successResponse(result, 'Project created'))
}

// GET /api/projects
export async function listProjectsHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const result = await projectsService.listProjects(userId)
  res.json(successResponse(result))
}

// GET /api/projects/:id
export async function getProjectHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const projectId = req.params['id'] as string
  const result = await projectsService.getProject(projectId, userId)
  if (!result) throw new AppError('Project not found or access denied', 403)
  res.json(successResponse(result))
}

// PATCH /api/projects/:id — OWNER only, enforced by projectRoleMiddleware
export async function updateProjectHandler(req: Request, res: Response): Promise<void> {
  const projectId = req.params['id'] as string
  const input = req.body as UpdateProjectInput
  const result = await projectsService.updateProject(projectId, input)
  res.json(successResponse(result, 'Project updated'))
}

// DELETE /api/projects/:id — OWNER only
export async function deleteProjectHandler(req: Request, res: Response): Promise<void> {
  const projectId = req.params['id'] as string
  await projectsService.deleteProject(projectId)
  res.json(successResponse(null, 'Project deleted'))
}

// GET /api/projects/:id/members
export async function listMembersHandler(req: Request, res: Response): Promise<void> {
  const projectId = req.params['id'] as string
  const result = await projectsService.listMembers(projectId)
  res.json(successResponse(result))
}

// PATCH /api/projects/:id/members/:memberId — OWNER only
export async function updateMemberRoleHandler(req: Request, res: Response): Promise<void> {
  const projectId = req.params['id'] as string
  const memberId = req.params['memberId'] as string
  const input = req.body as UpdateMemberRoleInput
  const result = await projectsService.updateMemberRole(projectId, memberId, input)
  if (!result) throw new AppError('Member not found', 404)
  res.json(successResponse(result, 'Member role updated'))
}

// DELETE /api/projects/:id/members/:memberId — OWNER only
export async function removeMemberHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const projectId = req.params['id'] as string
  const memberId = req.params['memberId'] as string
  await projectsService.removeMember(projectId, memberId, userId)
  res.json(successResponse(null, 'Member removed'))
}

// POST /api/projects/:id/invite — OWNER or MEMBER
export async function inviteMemberHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest
  const projectId = req.params['id'] as string
  const input = req.body as InviteMemberInput
  const result = await projectsService.inviteMember(
    projectId,
    input,
    authReq.user.id,
    authReq.user.name
  )
  res.status(201).json(successResponse(result, 'Invite sent'))
}

// POST /api/project-invites/accept/:token
export async function acceptInviteHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const token = req.params['token'] as string
  const result = await projectsService.acceptInvite(token, userId)
  res.json(successResponse(result, 'Invite accepted'))
}
