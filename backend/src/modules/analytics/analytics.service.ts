import { startOfDay, endOfDay, subDays, eachDayOfInterval, format } from 'date-fns'
import { prisma } from '../../config/database'
import { getHabitStreak } from '../habits/habits.service'

export async function getSummary(userId: string) {
  const [totalTasks, completedTasks, activeGoals, streak] = await Promise.all([
    prisma.task.count({ where: { userId } }),
    prisma.task.count({ where: { userId, status: 'DONE' } }),
    prisma.goal.count({ where: { userId, status: 'ACTIVE' } }),
    prisma.streak.findUnique({ where: { userId } }),
  ])

  return {
    totalTasks,
    completedTasks,
    currentStreak: streak?.currentStreak ?? 0,
    longestStreak: streak?.longestStreak ?? 0,
    activeGoals,
    totalTasksDone: streak?.totalTasksDone ?? 0,
  }
}

export async function getCompletionRate(userId: string, startDate: Date, endDate: Date) {
  const start = startOfDay(startDate)
  const end = endOfDay(endDate)

  // Get all tasks in range by scheduledAt or createdAt, grouped by day
  const tasks = await prisma.task.findMany({
    where: {
      userId,
      createdAt: { gte: start, lte: end },
    },
    select: { status: true, createdAt: true, completedAt: true },
  })

  const days = eachDayOfInterval({ start, end })
  const data = days.map(day => {
    const dayStart = startOfDay(day)
    const dayEnd = endOfDay(day)
    const dayTasks = tasks.filter(
      t => t.createdAt >= dayStart && t.createdAt <= dayEnd
    )
    const total = dayTasks.length
    const completed = dayTasks.filter(t => t.status === 'DONE').length
    const rate = total === 0 ? 0 : Math.round((completed / total) * 100) / 100
    return {
      date: format(day, 'yyyy-MM-dd'),
      total,
      completed,
      rate,
    }
  })

  return { data }
}

export async function getStreakHistory(userId: string, days: number) {
  const today = startOfDay(new Date())
  const startDate = subDays(today, days - 1)

  const logs = await prisma.taskCompletionLog.findMany({
    where: {
      userId,
      date: { gte: startDate, lte: endOfDay(today) },
    },
    select: { date: true, taskCount: true },
  })

  const logMap = new Map(logs.map(l => [format(startOfDay(l.date), 'yyyy-MM-dd'), l.taskCount]))

  const allDays = eachDayOfInterval({ start: startDate, end: today })
  const data = allDays.map(day => {
    const key = format(day, 'yyyy-MM-dd')
    const taskCount = logMap.get(key) ?? 0
    return {
      date: key,
      taskCount,
      hadActivity: taskCount > 0,
    }
  })

  return { data }
}

export async function getGoalCompletion(
  userId: string,
  type: string | undefined,
  startDate: Date,
  endDate: Date
) {
  const where: any = {
    userId,
    createdAt: { gte: startOfDay(startDate), lte: endOfDay(endDate) },
  }
  if (type) where.type = type

  const goals = await prisma.goal.findMany({
    where,
    select: { status: true, type: true, targetDate: true, startDate: true },
  })

  const total = goals.length
  const completed = goals.filter(g => g.status === 'COMPLETED').length

  return {
    data: [{ period: `${format(startDate, 'yyyy-MM-dd')} to ${format(endDate, 'yyyy-MM-dd')}`, total, completed }],
  }
}

export async function getProductivityByCategory(userId: string, startDate: Date, endDate: Date) {
  const start = startOfDay(startDate)
  const end = endOfDay(endDate)

  const tasks = await prisma.task.findMany({
    where: {
      userId,
      categoryId: { not: null },
      createdAt: { gte: start, lte: end },
    },
    select: {
      status: true,
      categoryId: true,
      category: { select: { id: true, name: true, color: true } },
    },
  })

  const categoryMap = new Map<string, { categoryId: string; categoryName: string; color: string; total: number; completed: number }>()

  for (const task of tasks) {
    if (!task.category) continue
    const key = task.category.id
    if (!categoryMap.has(key)) {
      categoryMap.set(key, {
        categoryId: task.category.id,
        categoryName: task.category.name,
        color: task.category.color,
        total: 0,
        completed: 0,
      })
    }
    const entry = categoryMap.get(key)!
    entry.total++
    if (task.status === 'DONE') entry.completed++
  }

  return { data: Array.from(categoryMap.values()) }
}

export async function getHabitAnalytics(
  userId: string,
  goalId: string,
  from: Date,
  to: Date
) {
  const logs = await prisma.habitLog.findMany({
    where: { userId, goalId, date: { gte: from, lte: to } },
    orderBy: { date: 'asc' },
    select: { date: true, missed: true },
  })
  const currentStreak = await getHabitStreak(goalId)
  return {
    currentStreak,
    logs: logs.map((l) => ({ date: l.date.toISOString().split('T')[0], missed: l.missed })),
  }
}
