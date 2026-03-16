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

// Helper: create a notification directly in the test DB
async function seedNotification(overrides: { read?: boolean; title?: string } = {}) {
  return testPrisma.notification.create({
    data: {
      userId,
      type: 'SYSTEM',
      title: overrides.title ?? 'Test notification',
      body: 'Test body',
      read: overrides.read ?? false,
    },
  })
}

describe('GET /api/notifications', () => {
  it('returns all notifications with unreadCount', async () => {
    await seedNotification({ read: false })
    await seedNotification({ read: true })
    const res = await api.get('/api/notifications').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.notifications).toHaveLength(2)
    expect(res.body.data.unreadCount).toBe(1)
  })

  it('filters by read=false', async () => {
    await seedNotification({ read: false })
    await seedNotification({ read: true })
    const res = await api.get('/api/notifications?read=false').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.notifications).toHaveLength(1)
    expect(res.body.data.notifications[0].read).toBe(false)
  })

  it('returns empty array for user with no notifications', async () => {
    const res = await api.get('/api/notifications').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.notifications).toHaveLength(0)
    expect(res.body.data.unreadCount).toBe(0)
  })
})

describe('PATCH /api/notifications/:id/read', () => {
  it('marks a notification as read', async () => {
    const notif = await seedNotification({ read: false })
    const res = await api.patch(`/api/notifications/${notif.id}/read`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.notification.read).toBe(true)
  })

  it('returns 404 for notification not owned by user', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const notif = await testPrisma.notification.create({
      data: { userId: otherAuth.userId, type: 'SYSTEM', title: 'Other', body: 'body' },
    })
    const res = await api.patch(`/api/notifications/${notif.id}/read`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(404)
  })
})

describe('PATCH /api/notifications/read-all', () => {
  it('marks all notifications as read and returns count', async () => {
    await seedNotification({ read: false })
    await seedNotification({ read: false })
    await seedNotification({ read: true })
    const res = await api.patch('/api/notifications/read-all').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.count).toBe(2) // Only 2 were unread
    const check = await api.get('/api/notifications').set('Authorization', `Bearer ${token}`)
    expect(check.body.data.unreadCount).toBe(0)
  })
})

describe('DELETE /api/notifications/:id', () => {
  it('deletes a notification', async () => {
    const notif = await seedNotification()
    const res = await api.delete(`/api/notifications/${notif.id}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    const check = await api.get('/api/notifications').set('Authorization', `Bearer ${token}`)
    expect(check.body.data.notifications).toHaveLength(0)
  })
})
