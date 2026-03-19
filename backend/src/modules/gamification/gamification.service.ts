import { startOfWeek, subWeeks, endOfWeek } from 'date-fns'
import { prisma } from '../../config/database'
import { XPTrack, XPReason, Prisma } from '@prisma/client'

// Level thresholds — index 0 = level 1
const LEVEL_THRESHOLDS = [0, 100, 300, 700, 1500, 3000, 6000, 10000]
const LEVEL_CLASSES = ['Peasant', 'Squire', 'Knight', 'Warrior', 'Champion', 'Hero', 'Titan', 'God']

export function levelFromXP(totalXP: number): number {
  let level = 1
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (totalXP >= LEVEL_THRESHOLDS[i]) level = i + 1
    else break
  }
  return level
}

export function classFromLevel(level: number): string {
  return LEVEL_CLASSES[level - 1] ?? 'Peasant'
}

export function xpToNextLevel(totalXP: number): { current: number; next: number | null; level: number } {
  const level = levelFromXP(totalXP)
  const current = LEVEL_THRESHOLDS[level - 1]
  const next = LEVEL_THRESHOLDS[level] ?? null
  return { current, next, level }
}

/**
 * Awards XP to a user for a given track/reason. Lazy-initialises UserLevel if missing.
 * Recalculates level and checks for level-up. Runs checkAchievements.
 */
export async function awardXP(
  userId: string,
  track: XPTrack,
  amount: number,
  reason: XPReason,
  metadata?: Record<string, unknown>
): Promise<{
  track: XPTrack
  amountEarned: number
  newXP: number
  leveledUp: boolean
  newLevel: number
  newClassName: string
  newAchievements: { key: string; name: string }[]
}> {
  // Record XP log
  await prisma.xPLog.create({
    data: { userId, track, amount, reason, metadata: metadata ? (metadata as Prisma.InputJsonValue) : undefined },
  })

  // Lazy-init and atomically update UserLevel
  const existing = await prisma.userLevel.findUnique({ where: { userId_track: { userId, track } } })
  const prevXP = existing?.totalXP ?? 0
  const prevLevel = levelFromXP(prevXP)

  const updated = await prisma.userLevel.upsert({
    where: { userId_track: { userId, track } },
    create: { userId, track, totalXP: amount, level: levelFromXP(amount) },
    update: { totalXP: { increment: amount } },
  })

  const newXP = updated.totalXP
  const newLevel = levelFromXP(newXP)

  if (newLevel !== updated.level) {
    await prisma.userLevel.update({
      where: { userId_track: { userId, track } },
      data: { level: newLevel },
    })
  }

  const leveledUp = newLevel > prevLevel
  const newAchievements = await checkAchievements(userId)

  return { track, amountEarned: amount, newXP, leveledUp, newLevel, newClassName: classFromLevel(newLevel), newAchievements }
}

/**
 * Evaluates all un-earned achievements and awards any newly met ones.
 * Returns keys+names of newly awarded achievements.
 */
export async function checkAchievements(userId: string): Promise<{ key: string; name: string }[]> {
  const earned = await prisma.userAchievement.findMany({
    where: { userId },
    select: { achievementKey: true },
  })
  const earnedKeys = new Set(earned.map(e => e.achievementKey))

  const allAchievements = await prisma.achievement.findMany({ select: { key: true, name: true } })
  const achievementNames = new Map(allAchievements.map(a => [a.key, a.name]))

  const [streak, userLevels, fitnessSessionCount, recentFitnessLogs, weeklyGoalLogs, perfectDayLogs] =
    await Promise.all([
      prisma.streak.findUnique({ where: { userId } }),
      prisma.userLevel.findMany({ where: { userId } }),
      prisma.xPLog.count({
        where: { userId, track: 'FITNESS', reason: 'HABIT_COMPLETE' },
      }),
      prisma.xPLog.findMany({
        where: { userId, track: 'FITNESS', reason: 'HABIT_COMPLETE' },
        orderBy: { createdAt: 'desc' },
        take: 31,
        select: { createdAt: true },
      }),
      prisma.xPLog.count({ where: { userId, reason: 'WEEKLY_GOAL' } }),
      prisma.xPLog.findMany({
        where: { userId, reason: 'PERFECT_DAY' },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ])

  const currentStreak = streak?.currentStreak ?? 0
  const totalTasksDone = streak?.totalTasksDone ?? 0
  const fitnessLevel = userLevels.find(l => l.track === 'FITNESS')?.level ?? 1
  const productivityLevel = userLevels.find(l => l.track === 'PRODUCTIVITY')?.level ?? 1
  const maxLevel = Math.max(fitnessLevel, productivityLevel)

  const hasPerfectWeek = (() => {
    if (perfectDayLogs.length < 7) return false
    const uniqueDates = [...new Set(perfectDayLogs.map(l => new Date(l.createdAt).toISOString().split('T')[0]))].sort()
    for (let i = 0; i <= uniqueDates.length - 7; i++) {
      let consecutive = true
      for (let j = 1; j < 7; j++) {
        const a = new Date(uniqueDates[i + j - 1])
        const b = new Date(uniqueDates[i + j])
        const diffDays = Math.round((b.getTime() - a.getTime()) / 86400000)
        if (diffDays !== 1) { consecutive = false; break }
      }
      if (consecutive) return true
    }
    return false
  })()

  const hasNeverSkipMonday = await (async () => {
    const now = new Date()
    const mondays: Date[] = []
    for (let w = 1; w <= 4; w++) {
      const weekStart = startOfWeek(subWeeks(now, w), { weekStartsOn: 1 })
      mondays.push(weekStart)
    }
    const fitnessGoals = await prisma.goal.findMany({
      where: { userId, track: 'FITNESS', isRecurring: true },
      select: { id: true },
    })
    if (fitnessGoals.length === 0) return false
    const goalIds = fitnessGoals.map(g => g.id)
    const logs = await prisma.habitLog.findMany({
      where: {
        userId,
        goalId: { in: goalIds },
        date: { in: mondays },
        missed: false,
      },
      select: { date: true },
    })
    const coveredDates = new Set(logs.map(l => new Date(l.date).toISOString().split('T')[0]))
    return mondays.every(m => coveredDates.has(m.toISOString().split('T')[0]))
  })()

  const hasMonthOfSteel = await (async () => {
    if (fitnessSessionCount < 30) return false
    const days = new Set(recentFitnessLogs.map(l => new Date(l.createdAt).toISOString().split('T')[0]))
    const now = new Date()
    for (let i = 0; i < 30; i++) {
      const d = new Date(now)
      d.setUTCDate(d.getUTCDate() - i)
      if (!days.has(d.toISOString().split('T')[0])) return false
    }
    return true
  })()

  const conditions: Record<string, boolean> = {
    first_blood: fitnessSessionCount >= 1,
    iron_will: fitnessSessionCount >= 30,
    never_skip_monday: hasNeverSkipMonday,
    century_lifts: fitnessSessionCount >= 100,
    month_of_steel: hasMonthOfSteel,
    fitness_god: fitnessLevel >= 8,
    getting_started: totalTasksDone >= 1,
    century_club: totalTasksDone >= 100,
    perfect_week: hasPerfectWeek,
    weekly_crusher: weeklyGoalLogs >= 5,
    unstoppable: currentStreak >= 50,
    productivity_god: productivityLevel >= 8,
    week_warrior: currentStreak >= 7,
    month_strong: currentStreak >= 30,
    rise_knight: maxLevel >= 3,
    rise_champion: maxLevel >= 5,
    titan_rises: maxLevel >= 7,
    the_one: fitnessLevel >= 8 && productivityLevel >= 8,
  }

  const toAward = Object.entries(conditions)
    .filter(([key, met]) => met && !earnedKeys.has(key) && achievementNames.has(key))
    .map(([key]) => key)

  if (toAward.length > 0) {
    await prisma.userAchievement.createMany({
      data: toAward.map(key => ({ userId, achievementKey: key })),
      skipDuplicates: true,
    })
  }

  const newAchievements: { key: string; name: string }[] = toAward.map(key => ({
    key,
    name: achievementNames.get(key) ?? key,
  }))
  return newAchievements
}

/**
 * Returns the full gamification profile for a user.
 */
export async function getProfile(userId: string) {
  const [userLevels, userAchievements, recentXP, allAchievements] = await Promise.all([
    prisma.userLevel.findMany({ where: { userId } }),
    prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
      orderBy: { earnedAt: 'desc' },
    }),
    prisma.xPLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.achievement.findMany({ orderBy: { key: 'asc' } }),
  ])

  const fitnessLevel = userLevels.find(l => l.track === 'FITNESS') ?? { totalXP: 0, level: 1 }
  const productivityLevel = userLevels.find(l => l.track === 'PRODUCTIVITY') ?? { totalXP: 0, level: 1 }
  const dominantLevel = fitnessLevel.level >= productivityLevel.level ? fitnessLevel : productivityLevel

  return {
    levels: {
      fitness: { ...fitnessLevel, class: classFromLevel(fitnessLevel.level), ...xpToNextLevel(fitnessLevel.totalXP) },
      productivity: { ...productivityLevel, class: classFromLevel(productivityLevel.level), ...xpToNextLevel(productivityLevel.totalXP) },
    },
    dominantClass: classFromLevel(dominantLevel.level),
    dominantLevel: dominantLevel.level,
    totalXP: fitnessLevel.totalXP + productivityLevel.totalXP,
    achievements: allAchievements.map(a => ({
      ...a,
      earned: userAchievements.some(ua => ua.achievementKey === a.key),
      earnedAt: userAchievements.find(ua => ua.achievementKey === a.key)?.earnedAt ?? null,
    })),
    recentXP,
  }
}

/**
 * Returns XP comparison between this week and last week.
 */
export async function getWeeklyComparison(userId: string) {
  const now = new Date()
  const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 })
  const thisWeekEnd = endOfWeek(now, { weekStartsOn: 1 })
  const lastWeekStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 })
  const lastWeekEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 })

  const [thisWeekXP, lastWeekXP, thisWeekPerfect, lastWeekPerfect, streak] = await Promise.all([
    prisma.xPLog.aggregate({
      where: { userId, createdAt: { gte: thisWeekStart, lte: thisWeekEnd } },
      _sum: { amount: true },
    }),
    prisma.xPLog.aggregate({
      where: { userId, createdAt: { gte: lastWeekStart, lte: lastWeekEnd } },
      _sum: { amount: true },
    }),
    prisma.xPLog.count({
      where: { userId, reason: 'PERFECT_DAY', createdAt: { gte: thisWeekStart, lte: thisWeekEnd } },
    }),
    prisma.xPLog.count({
      where: { userId, reason: 'PERFECT_DAY', createdAt: { gte: lastWeekStart, lte: lastWeekEnd } },
    }),
    prisma.streak.findUnique({ where: { userId }, select: { currentStreak: true } }),
  ])

  const thisXP = thisWeekXP._sum.amount ?? 0
  const lastXP = lastWeekXP._sum.amount ?? 0
  const xpDeltaPct = lastXP === 0 ? null : Math.round(((thisXP - lastXP) / lastXP) * 100)

  return {
    thisWeek: { xp: thisXP, perfectDays: thisWeekPerfect },
    lastWeek: { xp: lastXP, perfectDays: lastWeekPerfect },
    currentStreak: streak?.currentStreak ?? 0,
    xpDeltaPct,
    perfectDayDelta: thisWeekPerfect - lastWeekPerfect,
  }
}
