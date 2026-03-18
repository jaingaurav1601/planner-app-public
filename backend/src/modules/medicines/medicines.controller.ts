import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { DoseStatus } from '@prisma/client'
import { historyQuerySchema } from './medicines.schema'
import {
  getMedicines,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  getTodayDoses,
  logDose,
  getMedicineHistory,
} from './medicines.service'

export async function list(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const medicines = await getMedicines(userId)
  res.json(successResponse({ medicines }))
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { name, dosage, times } = req.body
  const medicine = await createMedicine(userId, { name, dosage, times })
  res.status(201).json(successResponse({ medicine }))
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const medicine = await updateMedicine(req.params['id'] as string, userId, req.body)
  res.json(successResponse({ medicine }))
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await deleteMedicine(req.params['id'] as string, userId)
  res.status(204).send()
}

export async function todayDoses(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const doses = await getTodayDoses(userId)
  res.json(successResponse({ doses }))
}

export async function logDoseHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const dose = await logDose(req.params['id'] as string, userId, req.body.status as DoseStatus)
  res.json(successResponse({ dose }))
}

export async function history(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const parsed = historyQuerySchema.safeParse(req.query)
  const days = parsed.success ? parsed.data.days : 30
  const logs = await getMedicineHistory(req.params['id'] as string, userId, days)
  res.json(successResponse({ logs }))
}
