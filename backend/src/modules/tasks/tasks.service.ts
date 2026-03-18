import { startOfDay, endOfDay } from 'date-fns'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { Prisma, TaskStatus, Priority } from '@prisma/client'
import { handleTaskCompletion } from '../streaks/streaks.service'
import { checkGoalsForTask } from '../goals/goals.service'

const TASK_SELECT = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  scheduledAt: true,
  dueDate: true,
  completedAt: true,
  categoryId: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, name: true, color: true } },
} as const

export async function getTasks(
  userId: string,
  query: {
    status?: string
    priority?: string
    categoryId?: string
    date?: Date
    search?: string
    page?: number
    limit?: number
  }
) {
  const { status, priority, categoryId, date, search, page = 1, limit = 20 } = query

  const where: Prisma.TaskWhereInput = { userId }

  if (status) where.status = status as TaskStatus
  if (priority) where.priority = priority as Priority
  if (categoryId) where.categoryId = categoryId
  if (date) {
    where.scheduledAt = {
      gte: startOfDay(date),
      lte: endOfDay(date),
    }
  }
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ]
  }

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      select: TASK_SELECT,
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.task.count({ where }),
  ])

  return { tasks, total, page, limit }
}

export async function getTodayTasks(userId: string) {
  const today = new Date()
  return getTasks(userId, { date: today, limit: 100 })
}

export async function getTaskById(id: string, userId: string) {
  const task = await prisma.task.findFirst({
    where: { id, userId },
    select: TASK_SELECT,
  })
  if (!task) throw new AppError('Task not found', 404)
  return task
}

export async function createTask(
  userId: string,
  data: {
    title: string
    description?: string
    priority?: string
    categoryId?: string
    scheduledAt?: Date
    dueDate?: Date
  }
) {
  return prisma.task.create({
    data: {
      title: data.title,
      description: data.description,
      priority: (data.priority as Priority) ?? Priority.MEDIUM,
      categoryId: data.categoryId,
      scheduledAt: data.scheduledAt,
      dueDate: data.dueDate,
      userId,
    },
    select: TASK_SELECT,
  })
}

export async function updateTask(
  id: string,
  userId: string,
  data: {
    title?: string
    description?: string | null
    priority?: string
    status?: string
    categoryId?: string | null
    scheduledAt?: Date | null
    dueDate?: Date | null
  }
) {
  const existing = await prisma.task.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Task not found', 404)

  return prisma.task.update({
    where: { id },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.priority !== undefined && { priority: data.priority as Priority }),
      ...(data.status !== undefined && { status: data.status as TaskStatus }),
      ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
      ...(data.scheduledAt !== undefined && { scheduledAt: data.scheduledAt }),
      ...(data.dueDate !== undefined && { dueDate: data.dueDate }),
    },
    select: TASK_SELECT,
  })
}

export async function deleteTask(id: string, userId: string) {
  const existing = await prisma.task.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Task not found', 404)
  await prisma.task.delete({ where: { id } })
}

export async function completeTask(id: string, userId: string) {
  const existing = await prisma.task.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Task not found', 404)
  if (existing.status === 'DONE') throw new AppError('Task is already completed', 400)

  const task = await prisma.task.update({
    where: { id },
    data: { status: 'DONE', completedAt: new Date() },
    select: TASK_SELECT,
  })

  const streakUpdated = await handleTaskCompletion(userId, new Date())

  await checkGoalsForTask(id, userId)

  // Flip HabitLog if this is a cron-generated habit task
  if (existing.isHabitTask) {
    const todayMidnight = startOfDay(new Date())
    const goalTask = await prisma.goalTask.findFirst({ where: { taskId: id } })
    if (goalTask) {
      await prisma.habitLog.upsert({
        where: { goalId_date: { goalId: goalTask.goalId, date: todayMidnight } },
        update: { missed: false },
        create: { goalId: goalTask.goalId, userId: existing.userId, date: todayMidnight, missed: false },
      })
    }
  }

  return { task, streakUpdated }
}
