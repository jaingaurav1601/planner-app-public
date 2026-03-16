import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb } from '../../../tests/helpers/testDb'

let token: string
let taskId: string

beforeEach(async () => {
  await resetDb()
  await createTestUser()
  const auth = await getAuthToken()
  token = auth.accessToken
  const taskRes = await api.post('/api/tasks')
    .set('Authorization', `Bearer ${token}`)
    .send({ title: 'Task to remind' })
  taskId = taskRes.body.data.task.id
})

afterAll(async () => {
  await disconnectTestDb()
})

describe('POST /api/reminders', () => {
  it('creates a reminder for a future time', async () => {
    const futureDate = new Date(Date.now() + 60 * 60 * 1000) // 1 hour from now
    const res = await api.post('/api/reminders')
      .set('Authorization', `Bearer ${token}`)
      .send({ taskId, remindAt: futureDate.toISOString() })
    expect(res.status).toBe(201)
    expect(res.body.data.reminder.taskId).toBe(taskId)
    expect(res.body.data.reminder.sent).toBe(false)
  })

  it('rejects reminder with past date', async () => {
    const pastDate = new Date(Date.now() - 1000)
    const res = await api.post('/api/reminders')
      .set('Authorization', `Bearer ${token}`)
      .send({ taskId, remindAt: pastDate.toISOString() })
    expect(res.status).toBe(400)
  })

  it('returns 404 for task not owned by user', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const otherTask = await api.post('/api/tasks')
      .set('Authorization', `Bearer ${otherAuth.accessToken}`)
      .send({ title: 'Other task' })
    const otherId = otherTask.body.data.task.id
    const futureDate = new Date(Date.now() + 60 * 60 * 1000)
    const res = await api.post('/api/reminders')
      .set('Authorization', `Bearer ${token}`)
      .send({ taskId: otherId, remindAt: futureDate.toISOString() })
    expect(res.status).toBe(404)
  })
})

describe('GET /api/reminders', () => {
  it('returns reminders for user', async () => {
    const futureDate = new Date(Date.now() + 60 * 60 * 1000)
    await api.post('/api/reminders')
      .set('Authorization', `Bearer ${token}`)
      .send({ taskId, remindAt: futureDate.toISOString() })
    const res = await api.get('/api/reminders').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.reminders).toHaveLength(1)
  })

  it('filters by taskId', async () => {
    const futureDate = new Date(Date.now() + 60 * 60 * 1000)
    await api.post('/api/reminders').set('Authorization', `Bearer ${token}`)
      .send({ taskId, remindAt: futureDate.toISOString() })
    const res = await api.get(`/api/reminders?taskId=${taskId}`).set('Authorization', `Bearer ${token}`)
    expect(res.body.data.reminders).toHaveLength(1)
    expect(res.body.data.reminders[0].taskId).toBe(taskId)
  })
})

describe('DELETE /api/reminders/:id', () => {
  it('deletes a reminder', async () => {
    const futureDate = new Date(Date.now() + 60 * 60 * 1000)
    const create = await api.post('/api/reminders').set('Authorization', `Bearer ${token}`)
      .send({ taskId, remindAt: futureDate.toISOString() })
    const id = create.body.data.reminder.id
    const res = await api.delete(`/api/reminders/${id}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    const check = await api.get('/api/reminders').set('Authorization', `Bearer ${token}`)
    expect(check.body.data.reminders).toHaveLength(0)
  })
})
