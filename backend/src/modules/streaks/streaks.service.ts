import { startOfDay, isSameDay, subDays } from 'date-fns'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { createNotification } from '../notifications/notifications.service'
import { STREAK_HISTORY_DAYS, MONDAY } from '../../constants/time'

/**
 * Pure function — calculates current streak length from a list of active dates.
 * Dates should be start-of-day UTC. The streak must include today or yesterday.
 */
export function calculateStreakFromLogs(dates: Date[]): number {
  if (dates.length === 0) return 0

  const sorted = [...dates].map(d => startOfDay(d)).sort((a, b) => b.getTime() - a.getTime())

  const today = startOfDay(new Date())
  const yesterday = subDays(today, 1)

  // Streak must end today or yesterday to be "current"
  if (!isSameDay(sorted[0], today) && !isSameDay(sorted[0], yesterday)) {
    return 0
  }

  let streak = 1
  for (let i = 1; i < sorted.length; i++) {
    const expected = subDays(sorted[i - 1], 1)
    if (isSameDay(sorted[i], expected)) {
      streak++
    } else {
      break
    }
  }

  return streak
}

/**
 * Called after a task is marked complete.
 * Returns true if this was the first completion of the day (streak day incremented).
 */
export async function handleTaskCompletion(userId: string, completedAt: Date): Promise<boolean> {
  const today = startOfDay(completedAt)

  // Upsert daily log
  await prisma.taskCompletionLog.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, taskCount: 1 },
    update: { taskCount: { increment: 1 } },
  })

  const streak = await prisma.streak.findUnique({ where: { userId } })
  if (!streak) {
    // Create streak record if missing (shouldn't happen after registration)
    await prisma.streak.create({ data: { userId, currentStreak: 1, longestStreak: 1, lastActiveDate: today, totalTasksDone: 1 } })
    return true
  }

  // Already counted today
  if (streak.lastActiveDate && isSameDay(streak.lastActiveDate, today)) {
    await prisma.streak.update({ where: { userId }, data: { totalTasksDone: { increment: 1 } } })
    return false
  }

  // Calculate new streak from logs
  const logs = await prisma.taskCompletionLog.findMany({
    where: { userId },
    select: { date: true },
    orderBy: { date: 'desc' },
    take: STREAK_HISTORY_DAYS,
  })

  const newStreak = calculateStreakFromLogs(logs.map(l => l.date))
  const longestStreak = Math.max(streak.longestStreak, newStreak)

  await prisma.streak.update({
    where: { userId },
    data: {
      currentStreak: newStreak,
      longestStreak,
      lastActiveDate: today,
      totalTasksDone: { increment: 1 },
    },
  })

  return true
}

export async function getStreak(userId: string) {
  const streak = await prisma.streak.findUnique({ where: { userId } })
  if (!streak) throw new AppError('Streak not found', 404)
  return streak
}

export async function applyStreakFreeze(userId: string) {
  const streak = await prisma.streak.findUnique({ where: { userId } })
  if (!streak) throw new AppError('Streak not found', 404)
  if (streak.freezesAvailable <= 0) {
    throw new AppError('No streak freezes available', 400)
  }
  return prisma.streak.update({
    where: { userId },
    data: {
      freezesAvailable: { decrement: 1 },
      freezesUsed: { increment: 1 },
    },
  })
}

/**
 * Nightly job helper: resets or freezes users whose streak is at risk.
 * Called by the cron job.
 */
export async function processNightlyStreaks(): Promise<void> {
  const today = startOfDay(new Date())
  const yesterday = subDays(today, 1)

  // Find users with active streaks who didn't have activity yesterday
  const atRiskStreaks = await prisma.streak.findMany({
    where: {
      currentStreak: { gt: 0 },
      lastActiveDate: { lt: yesterday },
    },
  })

  for (const streak of atRiskStreaks) {
    if (streak.freezesAvailable > 0) {
      // Apply freeze: preserve streak, consume one freeze
      await prisma.streak.update({
        where: { userId: streak.userId },
        data: {
          freezesAvailable: { decrement: 1 },
          freezesUsed: { increment: 1 },
        },
      })
      await createNotification(
        streak.userId,
        'STREAK_AT_RISK',
        'Streak freeze used!',
        `Your streak was preserved with a freeze. ${streak.freezesAvailable - 1} freezes remaining.`
      )
    } else {
      // Break the streak
      await prisma.streak.update({
        where: { userId: streak.userId },
        data: { currentStreak: 0 },
      })
      await createNotification(
        streak.userId,
        'STREAK_BROKEN',
        'Streak broken',
        `Your ${streak.currentStreak}-day streak has ended. Start a new one today!`
      )
    }
  }
}

export async function generateHabitTasks(): Promise<void> {
  const now = new Date()
  const todayMidnight = startOfDay(now)
  const isMonday = now.getDay() === MONDAY

  const recurringGoals = await prisma.goal.findMany({
    where: { isRecurring: true, status: 'ACTIVE' },
  })

  for (const goal of recurringGoals) {
    if (goal.type === 'WEEKLY' && !isMonday) continue

    // Idempotency: check if habit task already exists for today
    const existingTask = await prisma.task.findFirst({
      where: {
        userId: goal.userId,
        isHabitTask: true,
        scheduledAt: todayMidnight,
        goalTasks: { some: { goalId: goal.id } },
      },
    })
    if (existingTask) continue

    const task = await prisma.task.create({
      data: {
        title: goal.title,
        userId: goal.userId,
        isHabitTask: true,
        scheduledAt: todayMidnight,
        status: 'TODO',
      },
    })

    await prisma.goalTask.create({ data: { taskId: task.id, goalId: goal.id } })

    await prisma.habitLog.upsert({
      where: { goalId_date: { goalId: goal.id, date: todayMidnight } },
      update: {},
      create: { goalId: goal.id, userId: goal.userId, date: todayMidnight, missed: true },
    })
  }
}

export async function cleanupOldHabitTasks(): Promise<void> {
  const todayMidnight = startOfDay(new Date())
  await prisma.task.deleteMany({
    where: {
      isHabitTask: true,
      status: 'TODO',
      scheduledAt: { lt: todayMidnight },
    },
  })
}
