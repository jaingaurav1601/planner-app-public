import { startOfDay, endOfDay, subDays, eachDayOfInterval, format } from 'date-fns'
import { prisma } from '../../config/database'
import { getHabitStreak } from '../habits/habits.service'

/**
 * Returns a high-level productivity summary for the user.
 * @param userId - The authenticated user's ID
 * @returns Object with totalTasks, completedTasks, currentStreak, longestStreak, activeGoals, totalTasksDone
 */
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

/**
 * Calculates the task completion rate (percentage) for a date range.
 * Groups by day and returns a time-series array.
 * @param userId - The authenticated user's ID
 * @param startDate - Start of the date range (inclusive)
 * @param endDate - End of the date range (inclusive)
 * @returns Object with `data` array of { date, total, completed, rate } objects
 */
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

/**
 * Returns streak history as a time series: one entry per day in the last N days,
 * indicating whether the user had any task activity.
 * @param userId - The authenticated user's ID
 * @param days - Number of days to look back
 * @returns Object with `data` array of { date, taskCount, hadActivity } objects
 */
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

/**
 * Returns completion stats for goals created in a date range.
 * @param userId - The authenticated user's ID
 * @param type - Optional goal type filter (DAILY | WEEKLY)
 * @param startDate - Start of the date range
 * @param endDate - End of the date range
 * @returns Object with `data` array containing period label, total goals, and completed count
 */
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

/**
 * Returns task completion breakdown by category for a date range.
 * @param userId - The authenticated user's ID
 * @param startDate - Start of the date range
 * @param endDate - End of the date range
 * @returns Object with `data` array of { categoryId, categoryName, color, total, completed } objects
 */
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

/**
 * Returns habit analytics for a specific goal: current streak and daily log history.
 * @param userId - The authenticated user's ID
 * @param goalId - The habit goal to retrieve analytics for
 * @param from - Start of the date range
 * @param to - End of the date range
 * @returns Object with `currentStreak` (number) and `logs` array of { date, missed } entries
 */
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
