import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb } from '../../../tests/helpers/testDb'

let token: string

beforeEach(async () => {
  await resetDb()
  await createTestUser()
  const auth = await getAuthToken()
  token = auth.accessToken
})

afterAll(async () => {
  await disconnectTestDb()
})

describe('POST /api/categories', () => {
  it('creates category with name and default color', async () => {
    const res = await api.post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Work' })
    expect(res.status).toBe(201)
    expect(res.body.data.category.name).toBe('Work')
    expect(res.body.data.category.color).toBe('#6366f1')
  })

  it('creates category with custom color', async () => {
    const res = await api.post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Personal', color: '#ef4444' })
    expect(res.status).toBe(201)
    expect(res.body.data.category.color).toBe('#ef4444')
  })

  it('returns 409 for duplicate category name', async () => {
    await api.post('/api/categories').set('Authorization', `Bearer ${token}`).send({ name: 'Work' })
    const res = await api.post('/api/categories').set('Authorization', `Bearer ${token}`).send({ name: 'Work' })
    expect(res.status).toBe(409)
  })
})

describe('GET /api/categories', () => {
  it('returns all categories for user', async () => {
    await api.post('/api/categories').set('Authorization', `Bearer ${token}`).send({ name: 'Work' })
    await api.post('/api/categories').set('Authorization', `Bearer ${token}`).send({ name: 'Personal' })
    const res = await api.get('/api/categories').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.categories).toHaveLength(2)
  })
})
