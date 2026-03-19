import { endOfDay, startOfWeek, endOfWeek } from 'date-fns'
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

function makeDailyGoal() {
  const today = new Date()
  return {
    title: 'Daily goal',
    type: 'DAILY',
    startDate: today.toISOString(),
    targetDate: endOfDay(today).toISOString(),
  }
}

function makeWeeklyGoal() {
  const now = new Date()
  return {
    title: 'Weekly goal',
    type: 'WEEKLY',
    startDate: startOfWeek(now, { weekStartsOn: 1 }).toISOString(),
    targetDate: endOfWeek(now, { weekStartsOn: 1 }).toISOString(),
  }
}

describe('POST /api/goals', () => {
  it('creates a DAILY goal', async () => {
    const res = await api.post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send(makeDailyGoal())
    expect(res.status).toBe(201)
    expect(res.body.data.goal.type).toBe('DAILY')
    expect(res.body.data.goal.status).toBe('ACTIVE')
  })

  it('creates a WEEKLY goal', async () => {
    const res = await api.post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send(makeWeeklyGoal())
    expect(res.status).toBe(201)
    expect(res.body.data.goal.type).toBe('WEEKLY')
  })

  it('returns 400 if title is missing', async () => {
    const res = await api.post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'DAILY', startDate: new Date(), targetDate: new Date() })
    expect(res.status).toBe(400)
  })

  it('creates a recurring daily goal without targetDate', async () => {
    const res = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true, habitIcon: '🏋️' })
    expect(res.status).toBe(201)
    expect(res.body.data.goal.isRecurring).toBe(true)
    expect(res.body.data.goal.habitIcon).toBe('🏋️')
    expect(res.body.data.goal.targetDate).toBeNull()
  })

  it('rejects non-recurring goal without targetDate', async () => {
    const res = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Project', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: false })
    expect(res.status).toBe(400)
  })

  it('allows multiple active recurring DAILY goals', async () => {
    await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    const res = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Run', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    expect(res.status).toBe(201)
  })
})

describe('GET /api/goals/today', () => {
  it('returns null goal when no active daily goal', async () => {
    const res = await api.get('/api/goals/today').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.goal).toBeNull()
  })

  it('returns daily goal with progress 0/0 when no tasks linked', async () => {
    await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    const res = await api.get('/api/goals/today').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.goal).not.toBeNull()
    expect(res.body.data.progress).toEqual({ total: 0, done: 0, percentage: 0 })
  })
})

describe('POST /api/goals/:id/tasks and progress', () => {
  it('links a task to a goal and progress updates', async () => {
    const goalRes = await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    const goalId = goalRes.body.data.goal.id

    const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task A' })
    const taskId = taskRes.body.data.task.id

    const linkRes = await api.post(`/api/goals/${goalId}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ taskId })
    expect(linkRes.status).toBe(201)

    const progressRes = await api.get(`/api/goals/${goalId}`).set('Authorization', `Bearer ${token}`)
    expect(progressRes.body.data.progress).toEqual({ total: 1, done: 0, percentage: 0 })
  })

  it('updates progress to 100% after completing all linked tasks', async () => {
    const goalRes = await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    const goalId = goalRes.body.data.goal.id

    const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task B' })
    const taskId = taskRes.body.data.task.id

    await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)

    const progressRes = await api.get(`/api/goals/${goalId}`).set('Authorization', `Bearer ${token}`)
    expect(progressRes.body.data.progress.percentage).toBe(100)
    expect(progressRes.body.data.progress.done).toBe(1)
  })

  it('auto-completes goal when all tasks are done', async () => {
    const goalRes = await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    const goalId = goalRes.body.data.goal.id

    const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task C' })
    const taskId = taskRes.body.data.task.id

    await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)

    const goalCheck = await api.get(`/api/goals/${goalId}`).set('Authorization', `Bearer ${token}`)
    expect(goalCheck.body.data.goal.status).toBe('COMPLETED')
  })

  it('does not auto-complete recurring goal even when all tasks are done', async () => {
    const goalRes = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Daily Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    const goalId = goalRes.body.data.goal.id

    const taskRes = await api
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym task', priority: 'MEDIUM' })
    const taskId = taskRes.body.data.task.id

    await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)

    const goalCheck = await api.get(`/api/goals`).set('Authorization', `Bearer ${token}`)
    const goal = goalCheck.body.data.goals.find((g: any) => g.id === goalId)
    expect(goal.status).toBe('ACTIVE')
  })

  it('returns 409 if task already linked to goal', async () => {
    const goalRes = await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    const goalId = goalRes.body.data.goal.id
    const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task D' })
    const taskId = taskRes.body.data.task.id
    await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    const res = await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    expect(res.status).toBe(409)
  })

  it('awards 75 PRODUCTIVITY XP when a non-recurring goal is completed', async () => {
    const endOfToday = new Date()
    endOfToday.setHours(23, 59, 59, 999)
    const goalRes = await api.post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Finish book', type: 'DAILY', startDate: new Date().toISOString(), targetDate: endOfToday.toISOString() })
    const goalId = goalRes.body.data.goal.id

    // Add a task and complete it
    const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Read chapter' })
    const taskId = taskRes.body.data.task.id
    await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)

    const xpLog = await testPrisma.xPLog.findFirst({ where: { userId, reason: 'WEEKLY_GOAL' } })
    expect(xpLog).not.toBeNull()
    expect(xpLog?.amount).toBe(75)
    expect(xpLog?.track).toBe('PRODUCTIVITY')
  })

  it('does not award WEEKLY_GOAL XP for recurring goals', async () => {
    const goalRes = await api.post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Daily workout', type: 'DAILY', isRecurring: true, startDate: new Date().toISOString() })
    const goalId = goalRes.body.data.goal.id

    const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Workout' })
    const taskId = taskRes.body.data.task.id
    await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    await api.patch(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)

    const xpLog = await testPrisma.xPLog.findFirst({ where: { userId, reason: 'WEEKLY_GOAL' } })
    expect(xpLog).toBeNull()
  })
})

describe('DELETE /api/goals/:id/tasks/:taskId', () => {
  it('unlinks a task from a goal', async () => {
    const goalRes = await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    const goalId = goalRes.body.data.goal.id
    const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task E' })
    const taskId = taskRes.body.data.task.id
    await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
    const res = await api.delete(`/api/goals/${goalId}/tasks/${taskId}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
  })
})

describe('GET /api/goals', () => {
  it('returns goals filtered by type', async () => {
    await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeWeeklyGoal())
    const res = await api.get('/api/goals?type=DAILY').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.goals.every((g: any) => g.type === 'DAILY')).toBe(true)
  })
})

describe('PATCH /api/goals/:id', () => {
  it('updates goal title', async () => {
    const goalRes = await api.post('/api/goals').set('Authorization', `Bearer ${token}`).send(makeDailyGoal())
    const goalId = goalRes.body.data.goal.id
    const res = await api.patch(`/api/goals/${goalId}`).set('Authorization', `Bearer ${token}`).send({ title: 'Updated' })
    expect(res.status).toBe(200)
    expect(res.body.data.goal.title).toBe('Updated')
  })
})
