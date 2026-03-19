import { subDays, startOfDay } from 'date-fns'
import { calculateStreakFromLogs, handleTaskCompletion } from './streaks.service'
import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb, testPrisma } from '../../../tests/helpers/testDb'

// ── Pure unit tests (no DB needed) ──────────────────────────────────────────

describe('calculateStreakFromLogs', () => {
  it('returns 0 for empty logs', () => {
    expect(calculateStreakFromLogs([])).toBe(0)
  })

  it('returns 1 for single today entry', () => {
    const today = startOfDay(new Date())
    expect(calculateStreakFromLogs([today])).toBe(1)
  })

  it('returns streak length for consecutive days ending today', () => {
    const today = startOfDay(new Date())
    const days = [subDays(today, 2), subDays(today, 1), today]
    expect(calculateStreakFromLogs(days)).toBe(3)
  })

  it('returns current consecutive run when there is a gap', () => {
    const today = startOfDay(new Date())
    // day -3, day -2, gap at -1, then today
    const days = [subDays(today, 3), subDays(today, 2), today]
    expect(calculateStreakFromLogs(days)).toBe(1)
  })

  it('returns 0 when most recent activity is older than yesterday', () => {
    const today = startOfDay(new Date())
    const days = [subDays(today, 5), subDays(today, 4), subDays(today, 3)]
    expect(calculateStreakFromLogs(days)).toBe(0)
  })

  it('counts streak ending yesterday', () => {
    const today = startOfDay(new Date())
    const days = [subDays(today, 2), subDays(today, 1)]
    expect(calculateStreakFromLogs(days)).toBe(2)
  })
})

// ── Integration tests (DB needed) ───────────────────────────────────────────

let token: string
let userId: string
let taskId: string

beforeEach(async () => {
  await resetDb()
  await createTestUser()
  const auth = await getAuthToken()
  token = auth.accessToken
  userId = auth.userId
  const taskRes = await api.post('/api/tasks')
    .set('Authorization', `Bearer ${token}`)
    .send({ title: 'Test task' })
  taskId = taskRes.body.data.task.id
})

afterAll(async () => {
  await disconnectTestDb()
})

describe('PATCH /api/tasks/:id/complete', () => {
  it('marks task as DONE', async () => {
    const res = await api.patch(`/api/tasks/${taskId}/complete`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.task.status).toBe('DONE')
    expect(res.body.data.task.completedAt).toBeTruthy()
  })

  it('increments streak to 1 on first completion', async () => {
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)
    const streak = await api.get('/api/streaks').set('Authorization', `Bearer ${token}`)
    expect(streak.body.data.streak.currentStreak).toBe(1)
  })

  it('returns streakUpdated: true on first daily completion', async () => {
    const res = await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)
    expect(res.body.data.streakUpdated).toBe(true)
  })

  it('returns streakUpdated: false when completing second task same day', async () => {
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)
    const task2 = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task 2' })
    const task2Id = task2.body.data.task.id
    const res = await api.patch(`/api/tasks/${task2Id}/complete`).set('Authorization', `Bearer ${token}`)
    expect(res.body.data.streakUpdated).toBe(false)
  })

  it('returns 400 if task already completed', async () => {
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)
    const res = await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(400)
  })
})

describe('GET /api/streaks', () => {
  it('returns streak data', async () => {
    const res = await api.get('/api/streaks').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.streak).toMatchObject({
      currentStreak: 0,
      longestStreak: 0,
      freezesAvailable: 2,
      totalTasksDone: 0,
    })
  })
})

describe('POST /api/streaks/freeze', () => {
  it('decrements freezesAvailable', async () => {
    const res = await api.post('/api/streaks/freeze').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.streak.freezesAvailable).toBe(1)
    expect(res.body.data.streak.freezesUsed).toBe(1)
  })

  it('returns 400 when no freezes available', async () => {
    await api.post('/api/streaks/freeze').set('Authorization', `Bearer ${token}`)
    await api.post('/api/streaks/freeze').set('Authorization', `Bearer ${token}`)
    const res = await api.post('/api/streaks/freeze').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(400)
  })
})

describe('handleTaskCompletion — streak milestone XP', () => {
  it('awards 50 XP total (split 25+25) when streak hits 7', async () => {
    // Seed 6 existing completion log days (yesterday through 6 days ago)
    for (let i = 1; i <= 6; i++) {
      const d = subDays(new Date(), i)
      await testPrisma.taskCompletionLog.upsert({
        where: { userId_date: { userId, date: startOfDay(d) } },
        create: { userId, date: startOfDay(d), taskCount: 1 },
        update: {},
      })
    }
    await testPrisma.streak.update({
      where: { userId },
      data: { currentStreak: 6, lastActiveDate: startOfDay(subDays(new Date(), 1)) },
    })

    await handleTaskCompletion(userId, new Date())

    const fitnessXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'FITNESS', reason: 'STREAK_MILESTONE' } })
    const productivityXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'PRODUCTIVITY', reason: 'STREAK_MILESTONE' } })
    expect(fitnessXP?.amount).toBe(25)
    expect(productivityXP?.amount).toBe(25)
  })

  it('awards 150 XP total (split 75+75) when streak hits 30', async () => {
    for (let i = 1; i <= 29; i++) {
      const d = subDays(new Date(), i)
      await testPrisma.taskCompletionLog.upsert({
        where: { userId_date: { userId, date: startOfDay(d) } },
        create: { userId, date: startOfDay(d), taskCount: 1 },
        update: {},
      })
    }
    await testPrisma.streak.update({
      where: { userId },
      data: { currentStreak: 29, lastActiveDate: startOfDay(subDays(new Date(), 1)) },
    })

    await handleTaskCompletion(userId, new Date())

    const fitnessXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'FITNESS', reason: 'STREAK_MILESTONE' } })
    const productivityXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'PRODUCTIVITY', reason: 'STREAK_MILESTONE' } })
    expect(fitnessXP?.amount).toBe(75)
    expect(productivityXP?.amount).toBe(75)
  })
})
