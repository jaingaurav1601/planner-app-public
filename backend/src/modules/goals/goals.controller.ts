import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import {
  listGoals,
  getTodayGoal,
  getThisWeekGoal,
  getGoalById,
  createGoal,
  updateGoal,
  deleteGoal,
  linkTaskToGoal,
  unlinkTaskFromGoal,
} from './goals.service'
import { goalQuerySchema } from './goals.schema'

export async function list(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const query = goalQuerySchema.parse(req.query)
  const goals = await listGoals(userId, query)
  res.json(successResponse({ goals }))
}

export async function today(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const result = await getTodayGoal(userId)
  res.json(successResponse(result))
}

export async function thisWeek(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const result = await getThisWeekGoal(userId)
  res.json(successResponse(result))
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const result = await getGoalById(req.params['id'] as string, userId)
  res.json(successResponse(result))
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const goal = await createGoal(userId, req.body)
  res.status(201).json(successResponse({ goal }))
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const goal = await updateGoal(req.params['id'] as string, userId, req.body)
  res.json(successResponse({ goal }))
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await deleteGoal(req.params['id'] as string, userId)
  res.json(successResponse(null, 'Goal deleted'))
}

export async function linkTask(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { taskId } = req.body
  await linkTaskToGoal(req.params['id'] as string, taskId, userId)
  res.status(201).json(successResponse(null, 'Task linked to goal'))
}

export async function unlinkTask(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await unlinkTaskFromGoal(req.params['id'] as string, req.params['taskId'] as string, userId)
  res.json(successResponse(null, 'Task unlinked from goal'))
}
