import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { getTasks, getTodayTasks, getTaskById, createTask, updateTask, deleteTask, completeTask } from './tasks.service'
import { taskQuerySchema } from './tasks.schema'

export async function listTasks(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const query = taskQuerySchema.parse(req.query)
  const result = await getTasks(userId, query)
  res.json(successResponse(result))
}

export async function listTodayTasks(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const result = await getTodayTasks(userId)
  res.json(successResponse(result))
}

export async function getTask(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const task = await getTaskById(req.params['id'] as string, userId)
  res.json(successResponse({ task }))
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const task = await createTask(userId, req.body)
  res.status(201).json(successResponse({ task }))
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const task = await updateTask(req.params['id'] as string, userId, req.body)
  res.json(successResponse({ task }))
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await deleteTask(req.params['id'] as string, userId)
  res.json(successResponse(null, 'Task deleted'))
}

export async function complete(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const result = await completeTask(req.params['id'] as string, userId)
  res.json(successResponse(result))
}
