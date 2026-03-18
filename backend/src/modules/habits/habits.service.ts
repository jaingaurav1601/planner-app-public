import { startOfDay } from 'date-fns'
import { prisma } from '../../config/database'
import { MS_PER_DAY } from '../../constants/time'

/**
 * Calculates the current consecutive streak for a habit goal.
 * Uses MS_PER_DAY to compare log dates sequentially from today backwards.
 * Stops counting when a day is missed or a log is marked missed=true.
 * @param goalId - The recurring goal's ID
 * @returns Current habit streak length (0 if no logs or streak broken)
 */
export async function getHabitStreak(goalId: string): Promise<number> {
  const logs = await prisma.habitLog.findMany({
    where: { goalId },
    orderBy: { date: 'desc' },
  })
  if (logs.length === 0) return 0

  let streak = 0
  const today = startOfDay(new Date()).getTime()

  for (let i = 0; i < logs.length; i++) {
    const logDate = startOfDay(new Date(logs[i].date)).getTime()
    const expectedDate = today - i * MS_PER_DAY
    if (logDate !== expectedDate) break
    if (logs[i].missed) break
    streak++
  }
  return streak
}

/**
 * Returns today's habit tasks for the user, each enriched with the goal's icon and streak.
 * @param userId - The authenticated user's ID
 * @returns Array of today's habit tasks with goalId, habitIcon, and currentStreak
 */
export async function getTodayHabits(userId: string) {
  const todayMidnight = startOfDay(new Date())

  const tasks = await prisma.task.findMany({
    where: {
      userId,
      isHabitTask: true,
      scheduledAt: todayMidnight,
    },
    include: {
      goalTasks: {
        include: {
          goal: { select: { id: true, habitIcon: true } },
        },
      },
    },
  })

  return Promise.all(
    tasks.map(async (task) => {
      const goalTask = task.goalTasks[0]
      const goalId = goalTask?.goal.id ?? null
      const habitIcon = goalTask?.goal.habitIcon ?? null
      const habitStreak = goalId ? await getHabitStreak(goalId) : 0

      return {
        taskId: task.id,
        title: task.title,
        status: task.status,
        habitIcon,
        goalId,
        habitStreak,
        isCompleted: task.status === 'DONE',
      }
    })
  )
}
