import { startOfDay, startOfWeek, isMonday } from 'date-fns'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { createNotification } from '../notifications/notifications.service'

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
} as const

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
    }
  }
}

export async function listGoals(
  userId: string,
  query: { type?: string; status?: string }
) {
  const where: any = { userId }
  if (query.type) where.type = query.type
  if (query.status) where.status = query.status

  return prisma.goal.findMany({
    where,
    select: GOAL_SELECT,
    orderBy: { createdAt: 'desc' },
  })
}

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
  }
) {
  if (data.isRecurring) {
    const existing = await prisma.goal.findFirst({
      where: { userId, type: data.type as any, isRecurring: true, status: 'ACTIVE' },
    })
    if (existing) throw new AppError(`You already have an active recurring ${data.type} goal`, 400)
  }
  const goal = await prisma.goal.create({
    data: {
      title: data.title,
      description: data.description,
      type: data.type as any,
      startDate: data.startDate,
      targetDate: data.targetDate ?? null,
      isRecurring: data.isRecurring ?? false,
      habitIcon: data.habitIcon ?? null,
      userId,
    },
    select: GOAL_SELECT,
  })

  // For recurring goals: immediately generate today's habit task so it
  // appears on the dashboard right away. Cron handles subsequent days.
  if (goal.isRecurring) {
    const shouldCreate = goal.type === 'DAILY' || (goal.type === 'WEEKLY' && isMonday(new Date()))
    if (shouldCreate) {
      const todayMidnight = startOfDay(new Date())
      const task = await prisma.task.create({
        data: {
          title: goal.title,
          userId,
          isHabitTask: true,
          scheduledAt: todayMidnight,
          status: 'TODO',
        },
      })
      await prisma.goalTask.create({ data: { taskId: task.id, goalId: goal.id } })
      await prisma.habitLog.upsert({
        where: { goalId_date: { goalId: goal.id, date: todayMidnight } },
        update: {},
        create: { goalId: goal.id, userId, date: todayMidnight, missed: true },
      })
    }
  }

  return goal
}

export async function updateGoal(
  id: string,
  userId: string,
  data: { title?: string; description?: string; status?: string; habitIcon?: string }
) {
  const existing = await prisma.goal.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Goal not found', 404)
  return prisma.goal.update({
    where: { id },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.status !== undefined && { status: data.status as any }),
      ...(data.habitIcon !== undefined && { habitIcon: data.habitIcon }),
    },
    select: GOAL_SELECT,
  })
}

export async function deleteGoal(id: string, userId: string) {
  const existing = await prisma.goal.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Goal not found', 404)
  await prisma.goal.delete({ where: { id } })
}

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
 * Called after a task is completed — checks all goals containing that task
 * and auto-completes any that are 100% done.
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
