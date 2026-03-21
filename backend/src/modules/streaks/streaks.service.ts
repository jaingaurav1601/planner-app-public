import { startOfDay, startOfWeek, isSameDay, subDays } from 'date-fns'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { createNotification } from '../notifications/notifications.service'
import { STREAK_HISTORY_DAYS, MONDAY } from '../../constants/time'
import { awardXP } from '../gamification/gamification.service'

/**
 * Pure function — calculates current streak length from a list of task-completion dates.
 * Dates must be start-of-day UTC. The streak must include today or yesterday to be "current".
 * @param dates - Array of completion dates (order does not matter)
 * @returns Current consecutive-day streak length, or 0 if broken or empty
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
 * Records today as a task-completion day and updates the user's streak counter.
 * @param userId - The authenticated user's ID
 * @param completedAt - Date of task completion (typically new Date())
 * @returns true if the streak day was incremented (first completion today), false if already counted today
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

  // Streak milestone XP — split equally between both tracks
  if (newStreak === 7) {
    await awardXP(userId, 'FITNESS', 25, 'STREAK_MILESTONE', { streakLength: 7 })
    await awardXP(userId, 'PRODUCTIVITY', 25, 'STREAK_MILESTONE', { streakLength: 7 })
  } else if (newStreak === 30) {
    await awardXP(userId, 'FITNESS', 75, 'STREAK_MILESTONE', { streakLength: 30 })
    await awardXP(userId, 'PRODUCTIVITY', 75, 'STREAK_MILESTONE', { streakLength: 30 })
  }

  return true
}

/**
 * Returns the user's current streak record.
 * @param userId - The authenticated user's ID
 * @returns The Streak record
 * @throws AppError 404 if no streak exists for the user
 */
export async function getStreak(userId: string) {
  const streak = await prisma.streak.findUnique({ where: { userId } })
  if (!streak) throw new AppError('Streak not found', 404)
  return streak
}

/**
 * Consumes one streak freeze to protect the user's streak from breaking today.
 * Streak freezes are awarded at milestones.
 * @param userId - The authenticated user's ID
 * @throws AppError 400 if no freezes are available
 * @returns The updated Streak record
 */
export async function applyStreakFreeze(userId: string) {
  const streak = await prisma.streak.findUnique({ where: { userId } })
  if (!streak) throw new AppError('Streak not found', 404)
  if (streak.freezesAvailable <= 0) {
    throw new AppError('No streak freezes available', 400)
  }
  // Prevent burning multiple freezes in a single day
  if (streak.lastFreezeUsed && isSameDay(streak.lastFreezeUsed, new Date())) {
    throw new AppError('A streak freeze has already been used today', 400)
  }
  return prisma.streak.update({
    where: { userId },
    data: {
      freezesAvailable: { decrement: 1 },
      freezesUsed: { increment: 1 },
      lastFreezeUsed: new Date(),
    },
  })
}

/**
 * Nightly cron job — for users who did not complete a task yesterday:
 * if a streak freeze is available, consumes it and sends STREAK_AT_RISK notification;
 * otherwise resets currentStreak to 0 and sends STREAK_BROKEN notification.
 * Checks up to STREAK_HISTORY_DAYS recent completion logs per user.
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

/**
 * Daily cron job — generates one habit task per active recurring goal.
 * WEEKLY goals only generate on Mondays (MONDAY constant).
 * Idempotent: skips if a task already exists for today.
 * Also upserts a HabitLog with missed=true (flipped to false when the task is completed).
 */
export async function generateHabitTasks(): Promise<void> {
  const now = new Date()
  const todayMidnight = startOfDay(now)
  const weekStartMidnight = startOfWeek(now, { weekStartsOn: 1 }) // Monday

  const recurringGoals = await prisma.goal.findMany({
    where: { isRecurring: true, status: 'ACTIVE' },
  })

  for (const goal of recurringGoals) {
    // DAILY → task scheduled for today; WEEKLY → task scheduled for Monday of this week
    const scheduledAt = goal.type === 'WEEKLY' ? weekStartMidnight : todayMidnight

    // Idempotency: check if habit task already exists for this period
    const existingTask = await prisma.task.findFirst({
      where: {
        userId: goal.userId,
        isHabitTask: true,
        scheduledAt,
        goalTasks: { some: { goalId: goal.id } },
      },
    })
    if (existingTask) continue

    const task = await prisma.task.create({
      data: {
        title: goal.title,
        userId: goal.userId,
        isHabitTask: true,
        scheduledAt,
        status: 'TODO',
      },
    })

    await prisma.goalTask.create({ data: { taskId: task.id, goalId: goal.id } })

    await prisma.habitLog.upsert({
      where: { goalId_date: { goalId: goal.id, date: scheduledAt } },
      update: {},
      create: { goalId: goal.id, userId: goal.userId, date: scheduledAt, missed: true },
    })
  }
}

/**
 * Cleanup cron job — deletes all past uncompleted (TODO) habit tasks with a scheduledAt before today.
 * Prevents stale tasks from accumulating in the dashboard.
 */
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
