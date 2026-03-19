import { startOfDay, startOfWeek } from 'date-fns'
import { Prisma, GoalType, GoalStatus } from '@prisma/client'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { createNotification } from '../notifications/notifications.service'
import { awardXP } from '../gamification/gamification.service'

const GOAL_SELECT = {
  id: true,
  title: true,
  description: true,
  type: true,
  status: true,
  startDate: true,
  targetDate: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
  isRecurring: true,
  habitIcon: true,
  track: true,
} as const

/**
 * Calculates progress for a goal based on its linked tasks.
 * @param goalId - The goal ID
 * @returns Progress object with total task count, done count, and percentage (0–100)
 */
export async function getGoalProgress(goalId: string) {
  const goalTasks = await prisma.goalTask.findMany({
    where: { goalId },
    include: { task: { select: { status: true } } },
  })
  const total = goalTasks.length
  const done = goalTasks.filter(gt => gt.task.status === 'DONE').length
  const percentage = total === 0 ? 0 : Math.round((done / total) * 100)
  return { total, done, percentage }
}

/**
 * Checks if a non-recurring goal is 100% complete and marks it COMPLETED if so.
 * Sends a GOAL_COMPLETED notification. No-op for recurring goals.
 * @param goalId - The goal ID
 * @param userId - The authenticated user's ID
 */
export async function checkAndCompleteGoal(goalId: string, userId: string) {
  const goal = await prisma.goal.findUnique({ where: { id: goalId } })
  if (!goal || goal.isRecurring) return // recurring goals never auto-complete
  const progress = await getGoalProgress(goalId)
  if (progress.total > 0 && progress.percentage === 100) {
    if (goal.status === 'ACTIVE') {
      await prisma.goal.update({ where: { id: goalId }, data: { status: 'COMPLETED' } })
      await createNotification(
        userId,
        'GOAL_COMPLETED',
        'Goal completed!',
        `You've completed your goal: ${goal.title}`
      )
      // Award WEEKLY_GOAL XP — recurring goals already excluded by early return above
      await awardXP(userId, 'PRODUCTIVITY', 75, 'WEEKLY_GOAL', { goalId, goalTitle: goal.title })
    }
  }
}

/**
 * Lists all goals for a user, with optional type and status filters.
 * @param userId - The authenticated user's ID
 * @param query - Filter options: type (DAILY|WEEKLY), status
 * @returns Array of goals ordered by creation date descending
 */
export async function listGoals(
  userId: string,
  query: { type?: string; status?: string }
) {
  const where: Prisma.GoalWhereInput = { userId }
  if (query.type) where.type = query.type as GoalType
  if (query.status) where.status = query.status as GoalStatus

  return prisma.goal.findMany({
    where,
    select: GOAL_SELECT,
    orderBy: { createdAt: 'desc' },
  })
}

/**
 * Returns the active DAILY goal for today, including progress.
 * Includes both recurring goals and one-time goals whose targetDate is today or later.
 * @param userId - The authenticated user's ID
 * @returns Object with goal (or null) and progress
 */
export async function getTodayGoal(userId: string) {
  const today = new Date()
  const goal = await prisma.goal.findFirst({
    where: {
      userId,
      type: 'DAILY',
      status: 'ACTIVE',
      OR: [
        { isRecurring: true },
        { targetDate: { gte: startOfDay(today) } },
      ],
    },
    select: GOAL_SELECT,
  })
  if (!goal) return { goal: null, progress: { total: 0, done: 0, percentage: 0 } }
  const progress = await getGoalProgress(goal.id)
  return { goal, progress }
}

/**
 * Returns the active WEEKLY goal for this week, including progress.
 * @param userId - The authenticated user's ID
 * @returns Object with goal (or null) and progress
 */
export async function getThisWeekGoal(userId: string) {
  const now = new Date()
  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  const goal = await prisma.goal.findFirst({
    where: {
      userId,
      type: 'WEEKLY',
      status: 'ACTIVE',
      OR: [
        { isRecurring: true },
        { targetDate: { gte: weekStart } },
      ],
    },
    select: GOAL_SELECT,
  })
  if (!goal) return { goal: null, progress: { total: 0, done: 0, percentage: 0 } }
  const progress = await getGoalProgress(goal.id)
  return { goal, progress }
}

/**
 * Fetches a single goal by ID with its progress and linked tasks.
 * @param id - Goal ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 * @returns Object with goal, progress, and tasks array
 */
export async function getGoalById(id: string, userId: string) {
  const goal = await prisma.goal.findFirst({
    where: { id, userId },
    select: GOAL_SELECT,
  })
  if (!goal) throw new AppError('Goal not found', 404)
  const progress = await getGoalProgress(id)
  const tasks = await prisma.goalTask.findMany({
    where: { goalId: id },
    include: {
      task: {
        select: { id: true, title: true, status: true, priority: true, scheduledAt: true },
      },
    },
  })
  return { goal, progress, tasks: tasks.map(gt => gt.task) }
}

/**
 * Creates a new goal. For recurring goals, immediately creates today's habit task
 * and an initial HabitLog (so the dashboard reflects it without waiting for cron).
 * @param userId - The authenticated user's ID
 * @param data - Goal fields: title, type, startDate, targetDate (optional for recurring), isRecurring, habitIcon
 * @returns The created goal
 */
export async function createGoal(
  userId: string,
  data: {
    title: string
    description?: string
    type: string
    startDate: Date
    targetDate?: Date
    isRecurring?: boolean
    habitIcon?: string
    track?: string
  }
) {
  const goal = await prisma.goal.create({
    data: {
      title: data.title,
      description: data.description,
      type: data.type as GoalType,
      startDate: data.startDate,
      targetDate: data.targetDate ?? null,
      isRecurring: data.isRecurring ?? false,
      habitIcon: data.habitIcon ?? null,
      track: (data.track as 'FITNESS' | 'PRODUCTIVITY') ?? 'PRODUCTIVITY',
      userId,
    },
    select: GOAL_SELECT,
  })

  // For recurring goals: immediately generate the habit task so it
  // appears on the dashboard right away. Cron handles subsequent periods.
  if (goal.isRecurring) {
    const now = new Date()
    // DAILY → schedule for today; WEEKLY → schedule for start of current week (Monday)
    const scheduledAt =
      goal.type === 'WEEKLY'
        ? startOfWeek(now, { weekStartsOn: 1 })
        : startOfDay(now)

    // Check a task for this period doesn't already exist
    const existing = await prisma.goalTask.findFirst({
      where: {
        goalId: goal.id,
        task: { scheduledAt, isHabitTask: true },
      },
    })
    if (!existing) {
      const task = await prisma.task.create({
        data: {
          title: goal.title,
          userId,
          isHabitTask: true,
          scheduledAt,
          status: 'TODO',
        },
      })
      await prisma.goalTask.create({ data: { taskId: task.id, goalId: goal.id } })
      await prisma.habitLog.upsert({
        where: { goalId_date: { goalId: goal.id, date: scheduledAt } },
        update: {},
        create: { goalId: goal.id, userId, date: scheduledAt, missed: true },
      })
    }
  }

  return goal
}

/**
 * Updates an existing goal's mutable fields.
 * @param id - Goal ID
 * @param userId - The authenticated user's ID
 * @param data - Partial fields: title, description, status, habitIcon
 * @throws AppError 404 if not found
 * @returns The updated goal
 */
export async function updateGoal(
  id: string,
  userId: string,
  data: { title?: string; description?: string; status?: string; habitIcon?: string; track?: string }
) {
  const existing = await prisma.goal.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Goal not found', 404)
  return prisma.goal.update({
    where: { id },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.status !== undefined && { status: data.status as GoalStatus }),
      ...(data.habitIcon !== undefined && { habitIcon: data.habitIcon }),
      ...(data.track !== undefined && { track: data.track as 'FITNESS' | 'PRODUCTIVITY' }),
    },
    select: GOAL_SELECT,
  })
}

/**
 * Deletes a goal and all its linked GoalTask records (via cascade).
 * @param id - Goal ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteGoal(id: string, userId: string) {
  const existing = await prisma.goal.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Goal not found', 404)
  await prisma.goal.delete({ where: { id } })
}

/**
 * Links an existing task to a goal.
 * @param goalId - Goal ID
 * @param taskId - Task ID to link
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if goal or task not found, 409 if already linked
 * @returns The created GoalTask record
 */
export async function linkTaskToGoal(goalId: string, taskId: string, userId: string) {
  const goal = await prisma.goal.findFirst({ where: { id: goalId, userId } })
  if (!goal) throw new AppError('Goal not found', 404)
  const task = await prisma.task.findFirst({ where: { id: taskId, userId } })
  if (!task) throw new AppError('Task not found', 404)
  const existing = await prisma.goalTask.findUnique({
    where: { goalId_taskId: { goalId, taskId } },
  })
  if (existing) throw new AppError('Task already linked to this goal', 409)
  return prisma.goalTask.create({ data: { goalId, taskId } })
}

/**
 * Removes the link between a task and a goal.
 * @param goalId - Goal ID
 * @param taskId - Task ID to unlink
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if goal or link not found
 */
export async function unlinkTaskFromGoal(goalId: string, taskId: string, userId: string) {
  const goal = await prisma.goal.findFirst({ where: { id: goalId, userId } })
  if (!goal) throw new AppError('Goal not found', 404)
  const existing = await prisma.goalTask.findUnique({
    where: { goalId_taskId: { goalId, taskId } },
  })
  if (!existing) throw new AppError('Task not linked to this goal', 404)
  await prisma.goalTask.delete({ where: { goalId_taskId: { goalId, taskId } } })
}

/**
 * After a task is completed, checks all goals containing that task
 * and auto-completes any non-recurring goals that are 100% done.
 * @param taskId - The completed task's ID
 * @param userId - The authenticated user's ID
 */
export async function checkGoalsForTask(taskId: string, userId: string) {
  const goalTasks = await prisma.goalTask.findMany({
    where: { taskId },
    select: { goalId: true },
  })
  for (const { goalId } of goalTasks) {
    await checkAndCompleteGoal(goalId, userId)
  }
}
