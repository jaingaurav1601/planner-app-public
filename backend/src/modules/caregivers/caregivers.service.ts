import crypto from 'crypto'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { sendCaregiverInviteEmail } from '../../services/email.service'

const INVITE_TTL_MS = 72 * 60 * 60 * 1000 // 72 hours

function generateToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

export async function sendInvite(caregiverId: string, email: string): Promise<void> {
  const caregiver = await prisma.user.findUnique({
    where: { id: caregiverId },
    select: { id: true, name: true, email: true },
  })
  if (!caregiver) throw new AppError('Caregiver not found', 404)

  if (caregiver.email === email) {
    throw new AppError('You cannot invite yourself', 400)
  }

  // 409 if ACTIVE link already exists
  const dependent = await prisma.user.findUnique({ where: { email } })
  if (dependent) {
    const active = await prisma.caregiverLink.findFirst({
      where: { caregiverId, dependentId: dependent.id, status: 'ACTIVE' },
    })
    if (active) throw new AppError('An active caregiver link already exists for this user', 409)
  }

  const expiresAt = new Date(Date.now() + INVITE_TTL_MS)
  const token = generateToken()

  // Resend if a PENDING invite already exists for same caregiverId + email
  const existing = await prisma.caregiverInvite.findFirst({
    where: { caregiverId, email, accepted: false },
  })

  if (existing) {
    await prisma.caregiverInvite.update({
      where: { id: existing.id },
      data: { token, expiresAt },
    })
  } else {
    await prisma.caregiverInvite.create({
      data: { caregiverId, email, token, expiresAt },
    })
  }

  const emailSent = await sendCaregiverInviteEmail(email, caregiver.name, token)
  if (!emailSent) throw new AppError('Invite saved but failed to send email. Please try again.', 502)
}

export async function acceptInvite(dependentId: string, token: string): Promise<void> {
  const invite = await prisma.caregiverInvite.findUnique({ where: { token } })

  if (!invite) throw new AppError('Invite not found', 404)
  if (invite.accepted) throw new AppError('This invite has already been used', 409)
  if (invite.expiresAt < new Date()) throw new AppError('This invite has expired. Ask your caregiver to resend it.', 410)

  const dependent = await prisma.user.findUnique({
    where: { id: dependentId },
    select: { email: true },
  })
  if (!dependent) throw new AppError('User not found', 404)
  if (dependent.email !== invite.email) {
    throw new AppError('This invite was sent to a different email address', 403)
  }

  // Atomically mark accepted + create/reactivate ACTIVE link.
  // Use upsert because a REVOKED link may already exist (@@unique([caregiverId, dependentId])).
  await prisma.$transaction([
    prisma.caregiverInvite.update({
      where: { token },
      data: { accepted: true },
    }),
    prisma.caregiverLink.upsert({
      where: { caregiverId_dependentId: { caregiverId: invite.caregiverId, dependentId } },
      create: { caregiverId: invite.caregiverId, dependentId, status: 'ACTIVE' },
      update: { status: 'ACTIVE' },
    }),
  ])
}

export async function getLinks(userId: string) {
  const [managing, managedBy, pendingInvites] = await Promise.all([
    prisma.caregiverLink.findMany({
      where: { caregiverId: userId, status: 'ACTIVE' },
      include: { dependent: { select: { id: true, name: true, email: true } } },
    }),
    prisma.caregiverLink.findMany({
      where: { dependentId: userId, status: 'ACTIVE' },
      include: { caregiver: { select: { id: true, name: true, email: true } } },
    }),
    prisma.caregiverInvite.findMany({
      where: { caregiverId: userId, accepted: false, expiresAt: { gt: new Date() } },
      select: { id: true, email: true, expiresAt: true, createdAt: true },
    }),
  ])

  return { managing, managedBy, pendingInvites }
}

export async function revokeLink(callerId: string, linkId: string): Promise<void> {
  const link = await prisma.caregiverLink.findUnique({ where: { id: linkId } })
  if (!link) throw new AppError('Link not found', 404)
  if (link.caregiverId !== callerId && link.dependentId !== callerId) {
    throw new AppError('You do not have permission to revoke this link', 403)
  }
  if (link.status !== 'ACTIVE') throw new AppError('Link is not active', 400)

  await prisma.caregiverLink.update({ where: { id: linkId }, data: { status: 'REVOKED' } })
}
