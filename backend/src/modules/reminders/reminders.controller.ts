import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { getReminders, createReminder, deleteReminder } from './reminders.service'

export async function list(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const taskId = req.query.taskId as string | undefined
  const reminders = await getReminders(userId, taskId)
  res.json(successResponse({ reminders }))
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { taskId, remindAt } = req.body
  const reminder = await createReminder(userId, taskId, remindAt)
  res.status(201).json(successResponse({ reminder }))
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await deleteReminder(req.params['id'] as string, userId)
  res.json(successResponse(null, 'Reminder deleted'))
}
