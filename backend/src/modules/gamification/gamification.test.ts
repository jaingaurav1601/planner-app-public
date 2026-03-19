import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb, testPrisma } from '../../../tests/helpers/testDb'
import { awardXP, levelFromXP, checkAchievements } from './gamification.service'

const ACHIEVEMENT_KEYS = [
  { key: 'first_blood', name: 'First Blood', description: 'First fitness habit completed', icon: '⚔️', track: 'FITNESS' },
  { key: 'iron_will', name: 'Iron Will', description: '30 fitness sessions completed', icon: '💪', track: 'FITNESS' },
  { key: 'never_skip_monday', name: 'Never Skip Monday', description: '4 consecutive Mondays with fitness', icon: '📅', track: 'FITNESS' },
  { key: 'century_lifts', name: 'Century Lifts', description: '100 fitness sessions completed', icon: '🏋️', track: 'FITNESS' },
  { key: 'month_of_steel', name: 'Month of Steel', description: '30-day gym streak', icon: '🦾', track: 'FITNESS' },
  { key: 'fitness_god', name: 'Godlike', description: 'Reach Fitness God', icon: '👑', track: 'FITNESS' },
  { key: 'getting_started', name: 'Getting Started', description: 'First task completed', icon: '🚀', track: 'PRODUCTIVITY' },
  { key: 'century_club', name: 'Century Club', description: '100 tasks completed', icon: '💯', track: 'PRODUCTIVITY' },
  { key: 'perfect_week', name: 'Perfect Week', description: '7 consecutive perfect days', icon: '⭐', track: 'PRODUCTIVITY' },
  { key: 'weekly_crusher', name: 'Weekly Crusher', description: 'Complete 5 weekly goals', icon: '🎯', track: 'PRODUCTIVITY' },
  { key: 'unstoppable', name: 'Unstoppable', description: '50-day overall streak', icon: '⚡', track: 'PRODUCTIVITY' },
  { key: 'productivity_god', name: 'Productivity God', description: 'Reach Productivity God', icon: '🧠', track: 'PRODUCTIVITY' },
  { key: 'week_warrior', name: 'Week Warrior', description: '7-day streak', icon: '🔥', track: 'ANY' },
  { key: 'month_strong', name: 'Month Strong', description: '30-day streak', icon: '🏆', track: 'ANY' },
  { key: 'rise_knight', name: 'Rise of the Knight', description: 'Reach Knight on any track', icon: '🛡️', track: 'ANY' },
  { key: 'rise_champion', name: 'Rise of the Champion', description: 'Reach Champion on any track', icon: '⚔️', track: 'ANY' },
  { key: 'titan_rises', name: 'Titan Rises', description: 'Reach Titan on any track', icon: '🌟', track: 'ANY' },
  { key: 'the_one', name: 'The One', description: 'Reach God on both tracks', icon: '🔱', track: 'ANY' },
]

let token: string
let userId: string

beforeEach(async () => {
  await resetDb()
  for (const a of ACHIEVEMENT_KEYS) {
    await testPrisma.achievement.upsert({
      where: { key: a.key },
      update: {},
      create: a,
    })
  }
  await createTestUser()
  const auth = await getAuthToken()
  token = auth.accessToken
  userId = auth.userId
})

afterAll(async () => {
  await disconnectTestDb()
})

describe('levelFromXP', () => {
  it('returns level 1 for 0 XP', () => expect(levelFromXP(0)).toBe(1))
  it('returns level 2 for exactly 100 XP', () => expect(levelFromXP(100)).toBe(2))
  it('returns level 3 for 300 XP', () => expect(levelFromXP(300)).toBe(3))
  it('returns level 5 for 1500 XP', () => expect(levelFromXP(1500)).toBe(5))
  it('returns level 8 for 10000 XP', () => expect(levelFromXP(10000)).toBe(8))
  it('returns level 8 for XP beyond 10000', () => expect(levelFromXP(99999)).toBe(8))
  it('returns level 3 for 699 XP (just below Warrior threshold of 700)', () => expect(levelFromXP(699)).toBe(3))
})

describe('awardXP', () => {
  it('creates XPLog entry and initialises UserLevel', async () => {
    const result = await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    expect(result.newXP).toBe(10)
    expect(result.newLevel).toBe(1)
    expect(result.leveledUp).toBe(false)

    const log = await testPrisma.xPLog.findFirst({ where: { userId } })
    expect(log?.amount).toBe(10)
    expect(log?.track).toBe('PRODUCTIVITY')

    const level = await testPrisma.userLevel.findUnique({
      where: { userId_track: { userId, track: 'PRODUCTIVITY' } },
    })
    expect(level?.totalXP).toBe(10)
    expect(level?.level).toBe(1)
  })

  it('detects level-up when XP crosses threshold', async () => {
    const result = await awardXP(userId, 'PRODUCTIVITY', 100, 'HABIT_COMPLETE')
    expect(result.leveledUp).toBe(true)
    expect(result.newLevel).toBe(2)
  })

  it('accumulates XP across multiple calls', async () => {
    await awardXP(userId, 'FITNESS', 50, 'HABIT_COMPLETE')
    const second = await awardXP(userId, 'FITNESS', 60, 'HABIT_COMPLETE')
    expect(second.newXP).toBe(110)
    expect(second.newLevel).toBe(2) // crossed 100 threshold
  })

  it('treats FITNESS and PRODUCTIVITY as independent tracks', async () => {
    await awardXP(userId, 'FITNESS', 200, 'HABIT_COMPLETE')
    await awardXP(userId, 'PRODUCTIVITY', 50, 'HABIT_COMPLETE')

    const fitnessLevel = await testPrisma.userLevel.findUnique({
      where: { userId_track: { userId, track: 'FITNESS' } },
    })
    const productivityLevel = await testPrisma.userLevel.findUnique({
      where: { userId_track: { userId, track: 'PRODUCTIVITY' } },
    })
    expect(fitnessLevel?.totalXP).toBe(200)
    expect(productivityLevel?.totalXP).toBe(50)
  })
})

describe('checkAchievements — getting_started', () => {
  it('awards getting_started after first task completion XP', async () => {
    // Simulate totalTasksDone increment
    await testPrisma.streak.update({
      where: { userId },
      data: { totalTasksDone: 1 },
    })
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    const achievements = await testPrisma.userAchievement.findMany({ where: { userId } })
    expect(achievements.some(a => a.achievementKey === 'getting_started')).toBe(true)
  })

  it('does not double-award getting_started', async () => {
    await testPrisma.streak.update({ where: { userId }, data: { totalTasksDone: 5 } })
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    const achievements = await testPrisma.userAchievement.findMany({
      where: { userId, achievementKey: 'getting_started' },
    })
    expect(achievements).toHaveLength(1)
  })
})

describe('checkAchievements — level-based', () => {
  it('awards rise_knight when any track reaches level 3', async () => {
    await awardXP(userId, 'FITNESS', 300, 'HABIT_COMPLETE')
    const achievements = await testPrisma.userAchievement.findMany({ where: { userId } })
    expect(achievements.some(a => a.achievementKey === 'rise_knight')).toBe(true)
  })
})

describe('GET /api/gamification/profile', () => {
  it('returns empty profile for new user', async () => {
    const res = await api.get('/api/gamification/profile').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.levels.fitness.totalXP).toBe(0)
    expect(res.body.data.levels.productivity.totalXP).toBe(0)
    expect(res.body.data.achievements).toHaveLength(18) // all seeded achievements
  })

  it('reflects XP after award', async () => {
    await awardXP(userId, 'FITNESS', 15, 'HABIT_COMPLETE')
    const res = await api.get('/api/gamification/profile').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.levels.fitness.totalXP).toBe(15)
  })

  it('returns 401 without auth', async () => {
    const res = await api.get('/api/gamification/profile')
    expect(res.status).toBe(401)
  })
})

describe('GET /api/gamification/weekly-comparison', () => {
  it('returns this week and last week XP and perfectDays', async () => {
    const res = await api.get('/api/gamification/weekly-comparison').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveProperty('thisWeek')
    expect(res.body.data).toHaveProperty('lastWeek')
    expect(res.body.data).toHaveProperty('currentStreak')
    expect(typeof res.body.data.thisWeek.xp).toBe('number')
    expect(typeof res.body.data.thisWeek.perfectDays).toBe('number')
    expect(res.body.data).toHaveProperty('xpDeltaPct')
  })

  it('returns 401 without auth', async () => {
    const res = await api.get('/api/gamification/weekly-comparison')
    expect(res.status).toBe(401)
  })
})

describe('GET /api/gamification/xp-history', () => {
  it('returns recent XP logs', async () => {
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    const res = await api.get('/api/gamification/xp-history?limit=5').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.xpLogs).toHaveLength(1)
    expect(res.body.data.xpLogs[0].amount).toBe(10)
  })
})
