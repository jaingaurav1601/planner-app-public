import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb } from '../../../tests/helpers/testDb'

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

describe('POST /api/tasks', () => {
  it('creates task with required fields', async () => {
    const res = await api.post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Buy groceries' })
    expect(res.status).toBe(201)
    expect(res.body.data.task.title).toBe('Buy groceries')
    expect(res.body.data.task.priority).toBe('MEDIUM')
    expect(res.body.data.task.status).toBe('TODO')
    expect(res.body.data.task.userId).toBe(userId)
  })

  it('creates task with all fields', async () => {
    const res = await api.post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Work task',
        description: 'Some description',
        priority: 'HIGH',
        scheduledAt: new Date().toISOString(),
      })
    expect(res.status).toBe(201)
    expect(res.body.data.task.priority).toBe('HIGH')
    expect(res.body.data.task.description).toBe('Some description')
  })

  it('returns 400 if title is missing', async () => {
    const res = await api.post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ priority: 'LOW' })
    expect(res.status).toBe(400)
  })

  it('returns 401 without auth', async () => {
    const res = await api.post('/api/tasks').send({ title: 'X' })
    expect(res.status).toBe(401)
  })
})

describe('GET /api/tasks', () => {
  beforeEach(async () => {
    await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task 1', priority: 'HIGH' })
    await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task 2', priority: 'LOW' })
    await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task 3', priority: 'HIGH' })
  })

  it('returns all tasks for authenticated user', async () => {
    const res = await api.get('/api/tasks').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.tasks).toHaveLength(3)
    expect(res.body.data.total).toBe(3)
    expect(res.body.data.page).toBe(1)
  })

  it('filters by priority', async () => {
    const res = await api.get('/api/tasks?priority=HIGH').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.tasks).toHaveLength(2)
    expect(res.body.data.tasks.every((t: any) => t.priority === 'HIGH')).toBe(true)
  })

  it('filters by status', async () => {
    const res = await api.get('/api/tasks?status=TODO').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.tasks).toHaveLength(3)
  })

  it('searches by title', async () => {
    const res = await api.get('/api/tasks?search=Task 1').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.tasks).toHaveLength(1)
    expect(res.body.data.tasks[0].title).toBe('Task 1')
  })

  it('does not return tasks from other users', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const res = await api.get('/api/tasks').set('Authorization', `Bearer ${otherAuth.accessToken}`)
    expect(res.body.data.tasks).toHaveLength(0)
  })
})

describe('GET /api/tasks/today', () => {
  it('returns tasks scheduled for today', async () => {
    const today = new Date()
    today.setHours(10, 0, 0, 0)
    await api.post('/api/tasks').set('Authorization', `Bearer ${token}`)
      .send({ title: 'Today task', scheduledAt: today.toISOString() })
    await api.post('/api/tasks').set('Authorization', `Bearer ${token}`)
      .send({ title: 'No date task' })

    const res = await api.get('/api/tasks/today').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.tasks.some((t: any) => t.title === 'Today task')).toBe(true)
    expect(res.body.data.tasks.some((t: any) => t.title === 'No date task')).toBe(false)
  })
})

describe('PATCH /api/tasks/:id', () => {
  it('updates task title', async () => {
    const create = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Old title' })
    const id = create.body.data.task.id
    const res = await api.patch(`/api/tasks/${id}`).set('Authorization', `Bearer ${token}`).send({ title: 'New title' })
    expect(res.status).toBe(200)
    expect(res.body.data.task.title).toBe('New title')
  })

  it('updates task status', async () => {
    const create = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Task' })
    const id = create.body.data.task.id
    const res = await api.patch(`/api/tasks/${id}`).set('Authorization', `Bearer ${token}`).send({ status: 'IN_PROGRESS' })
    expect(res.status).toBe(200)
    expect(res.body.data.task.status).toBe('IN_PROGRESS')
  })

  it('returns 404 for task not owned by user', async () => {
    await createTestUser({ email: 'other2@test.com' })
    const otherAuth = await getAuthToken('other2@test.com', 'password123')
    const create = await api.post('/api/tasks').set('Authorization', `Bearer ${otherAuth.accessToken}`).send({ title: 'Other task' })
    const id = create.body.data.task.id
    const res = await api.patch(`/api/tasks/${id}`).set('Authorization', `Bearer ${token}`).send({ title: 'Hacked' })
    expect(res.status).toBe(404)
  })
})

describe('PATCH /api/tasks/:id/complete — XP', () => {
  it('awards XP when task is completed', async () => {
    const { prisma: testPrisma } = await import('../../config/database')
    const task = await testPrisma.task.create({
      data: { title: 'XP task', status: 'TODO', userId },
    })
    const res = await api.patch(`/api/tasks/${task.id}/complete`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.xpResult).toBeDefined()
    expect(res.body.data.xpResult.newXP).toBeGreaterThan(0)

    const xpLog = await testPrisma.xPLog.findFirst({ where: { userId } })
    expect(xpLog).not.toBeNull()
    expect(xpLog?.reason).toBe('HABIT_COMPLETE')
    expect(xpLog?.track).toBe('PRODUCTIVITY') // no goal → PRODUCTIVITY
  })

  it('awards FITNESS XP for tasks linked to a FITNESS goal', async () => {
    const { prisma: testPrisma } = await import('../../config/database')
    const goal = await testPrisma.goal.create({
      data: {
        title: 'Gym',
        type: 'DAILY',
        track: 'FITNESS',
        isRecurring: true,
        startDate: new Date(),
        userId,
      },
    })
    const task = await testPrisma.task.create({
      data: { title: 'Lift weights', status: 'TODO', userId, isHabitTask: true },
    })
    await testPrisma.goalTask.create({ data: { goalId: goal.id, taskId: task.id } })

    const res = await api.patch(`/api/tasks/${task.id}/complete`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)

    const xpLog = await testPrisma.xPLog.findFirst({ where: { userId } })
    expect(xpLog?.track).toBe('FITNESS')
    expect(xpLog?.amount).toBe(15)
    expect(res.body.data.xpResult.amountEarned).toBe(15)
  })
})

describe('PATCH /api/tasks/:id/complete — HabitLog', () => {
  it('flips HabitLog.missed to false when completing a habit task', async () => {
    // Create a recurring goal
    const goalRes = await api
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Gym', type: 'DAILY', startDate: new Date().toISOString(), isRecurring: true })
    const goalId = goalRes.body.data.goal.id

    // createGoal already created today's habit task — fetch it
    const { prisma } = await import('../../config/database')
    const todayMidnight = new Date(); todayMidnight.setHours(0,0,0,0)
    const task = await prisma.task.findFirstOrThrow({
      where: { userId, isHabitTask: true, scheduledAt: todayMidnight, goalTasks: { some: { goalId } } },
    })

    // Complete the task
    const res = await api
      .patch(`/api/tasks/${task.id}/complete`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)

    // HabitLog should now be missed=false
    const log = await prisma.habitLog.findFirst({ where: { goalId, date: todayMidnight } })
    expect(log?.missed).toBe(false)
  })
})

describe('DELETE /api/tasks/:id', () => {
  it('deletes task', async () => {
    const create = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Delete me' })
    const id = create.body.data.task.id
    const res = await api.delete(`/api/tasks/${id}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    const check = await api.get(`/api/tasks/${id}`).set('Authorization', `Bearer ${token}`)
    expect(check.status).toBe(404)
  })

  it('returns 404 for task not owned by user', async () => {
    await createTestUser({ email: 'other3@test.com' })
    const otherAuth = await getAuthToken('other3@test.com', 'password123')
    const create = await api.post('/api/tasks').set('Authorization', `Bearer ${otherAuth.accessToken}`).send({ title: 'Other' })
    const id = create.body.data.task.id
    const res = await api.delete(`/api/tasks/${id}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(404)
  })
})
