import { addDays, startOfDay, subDays, format } from 'date-fns'
import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb, testPrisma } from '../../../tests/helpers/testDb'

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

// Helper: create tasks with specific completedAt
async function seedCompletedTask(daysAgo: number) {
  const completedAt = subDays(new Date(), daysAgo)
  return testPrisma.task.create({
    data: {
      title: `Task from ${daysAgo} days ago`,
      status: 'DONE',
      completedAt,
      userId,
    },
  })
}

async function seedTask() {
  return testPrisma.task.create({
    data: { title: 'Pending task', status: 'TODO', userId },
  })
}

async function seedCompletionLog(daysAgo: number, taskCount = 1) {
  const date = startOfDay(subDays(new Date(), daysAgo))
  return testPrisma.taskCompletionLog.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, taskCount },
    update: { taskCount: { increment: taskCount } },
  })
}

describe('GET /api/analytics/summary', () => {
  it('returns zero stats for new user', async () => {
    const res = await api.get('/api/analytics/summary').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data).toMatchObject({
      totalTasks: 0,
      completedTasks: 0,
      currentStreak: 0,
      longestStreak: 0,
      activeGoals: 0,
      totalTasksDone: 0,
    })
  })

  it('counts tasks and streak data correctly', async () => {
    await seedTask()
    await seedCompletedTask(0)
    const res = await api.get('/api/analytics/summary').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.totalTasks).toBe(2)
    expect(res.body.data.completedTasks).toBe(1)
  })
})

describe('GET /api/analytics/streak-history', () => {
  it('returns 7 days of history by default', async () => {
    await seedCompletionLog(0, 3) // 3 tasks today
    await seedCompletionLog(2, 1) // 1 task 2 days ago

    const res = await api.get('/api/analytics/streak-history?days=7').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.data).toHaveLength(7)

    const today = res.body.data.data.find((d: any) => d.hadActivity === true && d.taskCount === 3)
    expect(today).toBeDefined()
  })

  it('includes days with no activity as hadActivity: false, taskCount: 0', async () => {
    const res = await api.get('/api/analytics/streak-history?days=7').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.data.every((d: any) => d.hadActivity === false)).toBe(true)
    expect(res.body.data.data.every((d: any) => d.taskCount === 0)).toBe(true)
  })
})

describe('GET /api/analytics/completion-rate', () => {
  it('returns daily completion rates for date range', async () => {
    const today = new Date()
    const startDate = subDays(today, 3).toISOString()
    const endDate = today.toISOString()

    await seedCompletedTask(0)
    await seedTask()

    const res = await api.get(`/api/analytics/completion-rate?startDate=${startDate}&endDate=${endDate}`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.data).toBeDefined()
    expect(Array.isArray(res.body.data.data)).toBe(true)
  })
})

describe('GET /api/analytics/productivity-by-category', () => {
  it('returns productivity grouped by category', async () => {
    const today = new Date()
    const startDate = subDays(today, 7).toISOString()
    const endDate = today.toISOString()

    const category = await testPrisma.category.create({
      data: { name: 'Work', color: '#6366f1', userId },
    })
    await testPrisma.task.create({
      data: { title: 'Work done', status: 'DONE', completedAt: today, categoryId: category.id, userId },
    })
    await testPrisma.task.create({
      data: { title: 'Work todo', status: 'TODO', categoryId: category.id, userId },
    })

    const res = await api.get(`/api/analytics/productivity-by-category?startDate=${startDate}&endDate=${endDate}`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.data.some((d: any) => d.categoryName === 'Work' && d.total === 2 && d.completed === 1)).toBe(true)
  })
})
