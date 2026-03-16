import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from './notifications.service'

export async function list(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const readFilter = req.query.read
  const filters: { read?: boolean } = {}
  if (readFilter === 'true') filters.read = true
  if (readFilter === 'false') filters.read = false
  const result = await getNotifications(userId, filters)
  res.json(successResponse(result))
}

export async function markRead(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const notification = await markNotificationAsRead(req.params['id'] as string, userId)
  res.json(successResponse({ notification }))
}

export async function markAllRead(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const count = await markAllNotificationsAsRead(userId)
  res.json(successResponse({ count }, `${count} notifications marked as read`))
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await deleteNotification(req.params['id'] as string, userId)
  res.json(successResponse(null, 'Notification deleted'))
}
