import { Router, Request, Response, NextFunction } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware, AuthenticatedRequest } from '../../middleware/auth.middleware'
import { validate } from '../../middleware/validate.middleware'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { ProjectRole } from '@prisma/client'
import {
  createProjectSchema,
  updateProjectSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
} from './projects.schema'
import {
  createProjectHandler,
  listProjectsHandler,
  getProjectHandler,
  updateProjectHandler,
  deleteProjectHandler,
  listMembersHandler,
  updateMemberRoleHandler,
  removeMemberHandler,
  inviteMemberHandler,
} from './projects.controller'

// ── Type augmentation ───────────────────────────────────────────────────────

export interface ProjectMemberRequest extends AuthenticatedRequest {
  projectMembership: {
    id: string
    role: ProjectRole
    userId: string
  }
}

// ── Role middleware ─────────────────────────────────────────────────────────

/**
 * Resolves the requesting user's ProjectMember record and attaches it to
 * req.projectMembership. Returns 403 if the user has no membership.
 * Must run after authMiddleware.
 */
async function projectMemberMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const projectId = req.params['id'] as string

  const membership = await prisma.projectMember.findFirst({
    where: { projectId, userId },
    select: { id: true, role: true, userId: true },
  })

  if (!membership) throw new AppError('You are not a member of this project', 403)

  ;(req as ProjectMemberRequest).projectMembership = membership
  next()
}

/**
 * Requires the resolved membership role to be one of the allowed roles.
 * Must run after projectMemberMiddleware.
 */
function requireRole(...allowedRoles: ProjectRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const { role } = (req as ProjectMemberRequest).projectMembership
    if (!allowedRoles.includes(role)) {
      throw new AppError('You do not have permission to perform this action', 403)
    }
    next()
  }
}

// ── Router ──────────────────────────────────────────────────────────────────

const router = Router()

// All routes require authentication
router.use(asyncHandler(authMiddleware))

// ── Project-level routes ────────────────────────────────────────────────────

router.post('/', validate(createProjectSchema), asyncHandler(createProjectHandler))
router.get('/', asyncHandler(listProjectsHandler))

router.get(
  '/:id',
  asyncHandler(projectMemberMiddleware),
  asyncHandler(getProjectHandler)
)

router.patch(
  '/:id',
  asyncHandler(projectMemberMiddleware),
  requireRole(ProjectRole.OWNER),
  validate(updateProjectSchema),
  asyncHandler(updateProjectHandler)
)

router.delete(
  '/:id',
  asyncHandler(projectMemberMiddleware),
  requireRole(ProjectRole.OWNER),
  asyncHandler(deleteProjectHandler)
)

// ── Member routes ───────────────────────────────────────────────────────────

router.get(
  '/:id/members',
  asyncHandler(projectMemberMiddleware),
  asyncHandler(listMembersHandler)
)

router.patch(
  '/:id/members/:memberId',
  asyncHandler(projectMemberMiddleware),
  requireRole(ProjectRole.OWNER),
  validate(updateMemberRoleSchema),
  asyncHandler(updateMemberRoleHandler)
)

router.delete(
  '/:id/members/:memberId',
  asyncHandler(projectMemberMiddleware),
  requireRole(ProjectRole.OWNER),
  asyncHandler(removeMemberHandler)
)

// ── Invite routes ───────────────────────────────────────────────────────────

// OWNER or MEMBER can invite — VIEWERs cannot
router.post(
  '/:id/invite',
  asyncHandler(projectMemberMiddleware),
  requireRole(ProjectRole.OWNER, ProjectRole.MEMBER),
  validate(inviteMemberSchema),
  asyncHandler(inviteMemberHandler)
)

export { router as projectsRouter }
