import { startOfDay, endOfDay } from 'date-fns'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { Prisma, TaskStatus, Priority, XPTrack } from '@prisma/client'
import { handleTaskCompletion } from '../streaks/streaks.service'
import { checkGoalsForTask } from '../goals/goals.service'
import { awardXP } from '../gamification/gamification.service'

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
  projectId: true,
  assigneeId: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, name: true, color: true } },
} as const

/**
 * Retrieves a paginated list of tasks for a user, with optional filters.
 * @param userId - The authenticated user's ID
 * @param query - Filter options: status, priority, categoryId, date, search, page, limit
 * @returns Paginated result with tasks array, total count, current page, and limit
 */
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

  // Visibility: personal tasks (no project) OR project tasks assigned to the user
  const filters: Prisma.TaskWhereInput[] = [
    { OR: [{ userId, projectId: null }, { assigneeId: userId }] },
  ]

  if (status) filters.push({ status: status as TaskStatus })
  if (priority) filters.push({ priority: priority as Priority })
  if (categoryId) filters.push({ categoryId })
  if (date) {
    filters.push({ scheduledAt: { gte: startOfDay(date), lte: endOfDay(date) } })
  }
  if (search) {
    filters.push({
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ],
    })
  }

  const where: Prisma.TaskWhereInput = { AND: filters }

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

/**
 * Returns all tasks scheduled for today.
 * @param userId - The authenticated user's ID
 * @returns Same shape as getTasks with up to 100 tasks
 */
export async function getTodayTasks(userId: string) {
  const today = new Date()
  return getTasks(userId, { date: today, limit: 100 })
}

/**
 * Fetches a single task by ID, scoped to the user.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 * @returns The task record
 */
export async function getTaskById(id: string, userId: string) {
  const task = await prisma.task.findFirst({
    where: { id, userId },
    select: TASK_SELECT,
  })
  if (!task) throw new AppError('Task not found', 404)
  return task
}

/**
 * Creates a new task for the user.
 * @param userId - The authenticated user's ID
 * @param data - Task fields: title (required), description, priority, categoryId, scheduledAt, dueDate
 * @returns The created task
 */
export async function createTask(
  userId: string,
  data: {
    title: string
    description?: string
    priority?: string
    categoryId?: string
    scheduledAt?: Date
    dueDate?: Date
    projectId?: string
    assigneeId?: string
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
      ...(data.projectId && { projectId: data.projectId }),
      ...(data.assigneeId && { assigneeId: data.assigneeId }),
    },
    select: TASK_SELECT,
  })
}

/**
 * Updates an existing task. Only provided fields are changed.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @param data - Partial task fields to update
 * @throws AppError 404 if not found
 * @returns The updated task
 */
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
    assigneeId?: string | null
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
      ...(data.assigneeId !== undefined && { assigneeId: data.assigneeId }),
    },
    select: TASK_SELECT,
  })
}

/**
 * Deletes a task permanently.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteTask(id: string, userId: string) {
  const existing = await prisma.task.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Task not found', 404)
  await prisma.task.delete({ where: { id } })
}

/**
 * Marks a task as DONE and triggers streak update, goal completion check,
 * and habit log update if the task is a cron-generated habit task.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found, 400 if already completed
 * @returns Object with the updated task and whether a streak was updated
 */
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

  // Single query for linked goal — used for both habit log and XP track
  const linkedGoalTask = await prisma.goalTask.findFirst({
    where: { taskId: id },
    include: { goal: { select: { track: true } } },
  })

  // Flip HabitLog if this is a cron-generated habit task
  if (existing.isHabitTask && linkedGoalTask) {
    const todayMidnight = startOfDay(new Date())
    await prisma.habitLog.upsert({
      where: { goalId_date: { goalId: linkedGoalTask.goalId, date: todayMidnight } },
      update: { missed: false },
      create: { goalId: linkedGoalTask.goalId, userId: existing.userId, date: todayMidnight, missed: false },
    })
  }

  // Determine XP track from linked goal's track field
  let xpTrack: XPTrack = 'PRODUCTIVITY'
  let xpAmount = 10

  if (linkedGoalTask?.goal.track === 'FITNESS') {
    xpTrack = 'FITNESS'
    xpAmount = 15
  }

  // Guard against re-awarding XP when a task is reopened then re-completed
  const alreadyAwarded = await prisma.xPLog.findFirst({
    where: { userId, reason: 'HABIT_COMPLETE', metadata: { path: ['taskId'], equals: id } },
  })

  const xpResult = alreadyAwarded
    ? null
    : await awardXP(userId, xpTrack, xpAmount, 'HABIT_COMPLETE', {
        taskId: id,
        taskTitle: existing.title,
      })

  return { task, streakUpdated, xpResult }
}
