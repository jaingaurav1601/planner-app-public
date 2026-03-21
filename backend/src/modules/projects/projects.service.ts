import crypto from 'crypto'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { sendProjectInviteEmail } from '../../services/email.service'
import type {
  CreateProjectInput,
  UpdateProjectInput,
  InviteMemberInput,
  UpdateMemberRoleInput,
} from './projects.schema'
import { ProjectRole } from '@prisma/client'

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

function generateToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

// ── Projects CRUD ──────────────────────────────────────────────────────────

export async function createProject(userId: string, input: CreateProjectInput) {
  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      createdById: userId,
      members: {
        create: { userId, role: ProjectRole.OWNER },
      },
    },
  })
  return { project, role: ProjectRole.OWNER }
}

export async function listProjects(userId: string) {
  const projects = await prisma.project.findMany({
    where: {
      members: { some: { userId } },
    },
    include: {
      members: {
        select: { id: true, role: true, userId: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  })
  return { projects }
}

export async function getProject(projectId: string, userId: string) {
  const membership = await prisma.projectMember.findFirst({
    where: { projectId, userId },
  })
  if (!membership) return null

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: {
        select: {
          id: true,
          role: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  })
  return { project }
}

export async function updateProject(projectId: string, input: UpdateProjectInput) {
  const project = await prisma.project.update({
    where: { id: projectId },
    data: input,
  })
  return { project }
}

export async function deleteProject(projectId: string) {
  await prisma.project.delete({ where: { id: projectId } })
}

// ── Members ────────────────────────────────────────────────────────────────

export async function listMembers(projectId: string) {
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: {
      id: true,
      role: true,
      user: { select: { id: true, name: true, email: true } },
    },
  })
  return { members }
}

export async function updateMemberRole(
  projectId: string,
  memberId: string,
  input: UpdateMemberRoleInput
) {
  const existing = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
  })
  if (!existing) return null

  const member = await prisma.projectMember.update({
    where: { id: memberId },
    data: { role: input.role as ProjectRole },
  })
  return { member }
}

export async function removeMember(
  projectId: string,
  memberId: string,
  requestingUserId: string
) {
  const membership = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
  })
  if (!membership) throw new AppError('Member not found', 404)

  if (membership.userId === requestingUserId) {
    throw new AppError('You cannot remove yourself from the project', 400)
  }

  await prisma.projectMember.delete({ where: { id: memberId } })
}

// ── Invites ────────────────────────────────────────────────────────────────

export async function inviteMember(
  projectId: string,
  input: InviteMemberInput,
  inviterUserId: string,
  inviterName: string
) {
  // Check if the email belongs to an existing member
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  })
  if (existingUser) {
    const alreadyMember = await prisma.projectMember.findFirst({
      where: { projectId, userId: existingUser.id },
    })
    if (alreadyMember) throw new AppError('User is already a member of this project', 409)
  }

  // Prevent duplicate pending invites for the same email
  const existingInvite = await prisma.projectInvite.findFirst({
    where: { projectId, email: input.email, accepted: false, expiresAt: { gt: new Date() } },
  })
  if (existingInvite) throw new AppError('An invite for this email is already pending', 409)

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true },
  })
  if (!project) throw new AppError('Project not found', 404)

  const token = generateToken()
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS)

  const invite = await prisma.projectInvite.create({
    data: {
      projectId,
      invitedBy: inviterUserId,
      email: input.email,
      role: input.role as ProjectRole,
      token,
      expiresAt,
    },
  })

  // Send email best-effort — invite is already persisted and can be resent
  await sendProjectInviteEmail(input.email, inviterName, project.name, input.role, token)

  return { invite }
}

export async function acceptInvite(token: string, userId: string) {
  const invite = await prisma.projectInvite.findUnique({ where: { token } })

  if (!invite || invite.accepted || invite.expiresAt < new Date()) {
    throw new AppError('This invite link is invalid or has expired', 400)
  }

  // Use an interactive transaction to atomically check membership and create it
  const member = await prisma.$transaction(async (tx) => {
    const alreadyMember = await tx.projectMember.findFirst({
      where: { projectId: invite.projectId, userId },
    })
    if (alreadyMember) throw new AppError('You are already a member of this project', 409)

    const newMember = await tx.projectMember.create({
      data: { projectId: invite.projectId, userId, role: invite.role },
    })
    await tx.projectInvite.update({ where: { token }, data: { accepted: true } })
    return newMember
  })

  const project = await prisma.project.findUnique({ where: { id: invite.projectId } })

  return { project, member }
}
