import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { getCategories, createCategory, updateCategory, deleteCategory } from './categories.service'

export async function list(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const categories = await getCategories(userId)
  res.json(successResponse({ categories }))
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const category = await createCategory(userId, req.body.name, req.body.color)
  res.status(201).json(successResponse({ category }))
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const category = await updateCategory(req.params['id'] as string, userId, req.body)
  res.json(successResponse({ category }))
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await deleteCategory(req.params['id'] as string, userId)
  res.json(successResponse(null, 'Category deleted'))
}
