import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb } from '../../../tests/helpers/testDb'
import { prisma } from '../../config/database'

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

describe('GET /api/habits/today', () => {
  it('returns empty array when no habit tasks today', async () => {
    const res = await api.get('/api/habits/today').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data).toEqual([])
  })

  it('returns today habit tasks with goal metadata and streak', async () => {
    // createGoal auto-creates today's habit task
    const goalRes = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true, habitIcon: '🏋️' })
    const goalId = goalRes.body.data.goal.id

    // Fetch the auto-created task
    const todayMidnight = new Date(); todayMidnight.setHours(0,0,0,0)
    const task = await prisma.task.findFirstOrThrow({
      where: { userId, isHabitTask: true, scheduledAt: todayMidnight, goalTasks: { some: { goalId } } },
    })

    const res = await api.get('/api/habits/today').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(1)
    expect(res.body.data[0].taskId).toBe(task.id)
    expect(res.body.data[0].habitIcon).toBe('🏋️')
    expect(res.body.data[0].goalId).toBe(goalId)
    expect(res.body.data[0].habitStreak).toBe(0)
    expect(res.body.data[0].isCompleted).toBe(false)
  })
})

describe('getHabitStreak', () => {
  it('returns 0 for no logs', async () => {
    const { getHabitStreak } = await import('./habits.service')
    expect(await getHabitStreak('nonexistent')).toBe(0)
  })

  it('returns consecutive streak count', async () => {
    const { getHabitStreak } = await import('./habits.service')
    const goalRes = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    const goalId = goalRes.body.data.goal.id

    // 3 consecutive completed days (upsert today since createGoal already inserted it)
    for (let i = 2; i >= 0; i--) {
      const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - i)
      await prisma.habitLog.upsert({
        where: { goalId_date: { goalId, date: d } },
        update: { missed: false },
        create: { goalId, userId, date: d, missed: false },
      })
    }
    expect(await getHabitStreak(goalId)).toBe(3)
  })

  it('resets on missed day', async () => {
    const { getHabitStreak } = await import('./habits.service')
    const goalRes = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    const goalId = goalRes.body.data.goal.id

    // missed 2 days ago, completed yesterday and today (upsert today since createGoal already inserted it)
    const d2 = new Date(); d2.setHours(0,0,0,0); d2.setDate(d2.getDate() - 2)
    const d1 = new Date(); d1.setHours(0,0,0,0); d1.setDate(d1.getDate() - 1)
    const d0 = new Date(); d0.setHours(0,0,0,0)
    await prisma.habitLog.create({ data: { goalId, userId, date: d2, missed: true } })
    await prisma.habitLog.create({ data: { goalId, userId, date: d1, missed: false } })
    await prisma.habitLog.upsert({
      where: { goalId_date: { goalId, date: d0 } },
      update: { missed: false },
      create: { goalId, userId, date: d0, missed: false },
    })
    expect(await getHabitStreak(goalId)).toBe(2)
  })
})

describe('GET /api/analytics/habits', () => {
  it('returns 400 when goalId is missing', async () => {
    const res = await api
      .get('/api/analytics/habits')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/goalId/i)
  })

  it('returns currentStreak and logs array for a recurring goal', async () => {
    const goalRes = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    const goalId = goalRes.body.data.goal.id

    // Insert 2 completed days (upsert today since createGoal already inserted it)
    const d1 = new Date(); d1.setHours(0,0,0,0); d1.setDate(d1.getDate() - 1)
    const d0 = new Date(); d0.setHours(0,0,0,0)
    await prisma.habitLog.create({ data: { goalId, userId, date: d1, missed: false } })
    await prisma.habitLog.upsert({
      where: { goalId_date: { goalId, date: d0 } },
      update: { missed: false },
      create: { goalId, userId, date: d0, missed: false },
    })

    const from = new Date(Date.now() - 30 * 86400000).toISOString()
    const to = new Date().toISOString()
    const res = await api
      .get(`/api/analytics/habits?goalId=${goalId}&from=${from}&to=${to}`)
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.currentStreak).toBe(2)
    expect(Array.isArray(res.body.data.logs)).toBe(true)
    expect(res.body.data.logs).toHaveLength(2)
    expect(res.body.data.logs[0]).toHaveProperty('date')
    expect(res.body.data.logs[0]).toHaveProperty('missed')
  })
})

describe('generateHabitTasks (cron phase 2)', () => {
  it('creates tasks and HabitLogs for all active recurring goals', async () => {
    const { generateHabitTasks } = await import('../streaks/streaks.service')
    // Create two recurring goals (one DAILY, one WEEKLY)
    await api.post('/api/goals').set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    await api.post('/api/goals').set('Authorization', `Bearer ${token}`)
      .send({ title: 'Read', type: 'WEEKLY', startDate: new Date().toISOString(), isRecurring: true })

    await generateHabitTasks()
    const tasks = await prisma.task.findMany({ where: { userId, isHabitTask: true } })
    const logs = await prisma.habitLog.findMany({ where: { userId } })

    // DAILY goal always creates task; WEEKLY only on Monday
    const isMonday = new Date().getDay() === 1
    const expectedCount = isMonday ? 2 : 1
    expect(tasks.length).toBe(expectedCount)
    expect(logs.length).toBe(expectedCount)
    expect(logs.every((l) => l.missed === true)).toBe(true)
  })

  it('is idempotent — running twice creates no duplicates', async () => {
    const { generateHabitTasks } = await import('../streaks/streaks.service')
    await api.post('/api/goals').set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    await generateHabitTasks()
    await generateHabitTasks()
    const tasks = await prisma.task.findMany({ where: { userId, isHabitTask: true } })
    expect(tasks.length).toBe(1)
  })
})

describe('cleanupOldHabitTasks (cron phase 3)', () => {
  it('deletes TODO habit tasks from previous days', async () => {
    const { cleanupOldHabitTasks } = await import('../streaks/streaks.service')
    const yesterday = new Date(); yesterday.setHours(0,0,0,0); yesterday.setDate(yesterday.getDate() - 1)
    const task = await prisma.task.create({
      data: { title: 'Old habit', userId, isHabitTask: true, scheduledAt: yesterday, status: 'TODO' }
    })
    await cleanupOldHabitTasks()
    const found = await prisma.task.findUnique({ where: { id: task.id } })
    expect(found).toBeNull()
  })

  it('does NOT delete IN_PROGRESS habit tasks', async () => {
    const { cleanupOldHabitTasks } = await import('../streaks/streaks.service')
    const yesterday = new Date(); yesterday.setHours(0,0,0,0); yesterday.setDate(yesterday.getDate() - 1)
    const task = await prisma.task.create({
      data: { title: 'In progress habit', userId, isHabitTask: true, scheduledAt: yesterday, status: 'IN_PROGRESS' }
    })
    await cleanupOldHabitTasks()
    const found = await prisma.task.findUnique({ where: { id: task.id } })
    expect(found).not.toBeNull()
  })
})
