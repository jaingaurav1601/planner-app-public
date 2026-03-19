import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb, testPrisma } from '../../../tests/helpers/testDb'
import { awardXP, levelFromXP, checkAchievements } from './gamification.service'

let token: string
let userId: string

beforeEach(async () => {
  await resetDb()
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
  beforeAll(async () => {
    // Seed achievements so the profile endpoint can return all 18.
    // resetDb() truncates the Achievement table; re-seed here to keep tests self-contained.
    const ACHIEVEMENT_KEYS = [
      'first_blood','iron_will','never_skip_monday','century_lifts','month_of_steel','fitness_god',
      'getting_started','century_club','perfect_week','weekly_crusher','unstoppable','productivity_god',
      'week_warrior','month_strong','rise_knight','rise_champion','titan_rises','the_one',
    ]
    for (const key of ACHIEVEMENT_KEYS) {
      await testPrisma.achievement.upsert({
        where: { key },
        update: {},
        create: { key, name: key, description: key, icon: '🏆', track: 'ANY' },
      })
    }
  })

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
