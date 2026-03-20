import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { AppError } from '../../utils/errors'
import { successResponse } from '../../utils/apiResponse'
import * as caregiverService from './caregivers.service'

export async function inviteHandler(req: Request, res: Response): Promise<void> {
  const { email } = req.body as { email: string }
  await caregiverService.sendInvite((req as AuthenticatedRequest).originalUser.id, email)
  res.status(201).json(successResponse(null, 'Invite sent'))
}

export async function acceptHandler(req: Request, res: Response): Promise<void> {
  const token = req.params['token'] as string
  // Uses originalUser.id because the dependent must accept as themselves.
  await caregiverService.acceptInvite((req as AuthenticatedRequest).originalUser.id, token)
  res.json(successResponse(null, 'Invite accepted'))
}

export async function getLinksHandler(req: Request, res: Response): Promise<void> {
  const links = await caregiverService.getLinks((req as AuthenticatedRequest).originalUser.id)
  res.json(successResponse(links))
}

export async function revokeLinkHandler(req: Request, res: Response): Promise<void> {
  // Block if acting-as — must revoke as yourself
  if (req.headers['x-acting-as']) {
    throw new AppError('Cannot revoke a caregiver link while acting as another user', 403)
  }
  await caregiverService.revokeLink(
    (req as AuthenticatedRequest).originalUser.id,
    req.params['linkId'] as string
  )
  res.json(successResponse(null, 'Link revoked'))
}
