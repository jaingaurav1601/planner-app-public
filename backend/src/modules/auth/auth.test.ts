import { api } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb } from '../../../tests/helpers/testDb'

beforeEach(async () => {
  await resetDb()
})

afterAll(async () => {
  await disconnectTestDb()
})

describe('POST /api/auth/register', () => {
  it('creates user and returns tokens', async () => {
    const res = await api.post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@test.com',
      password: 'secret123',
    })
    expect(res.status).toBe(201)
    expect(res.body.data).toHaveProperty('accessToken')
    expect(res.body.data).toHaveProperty('refreshToken')
    expect(res.body.data.user.email).toBe('alice@test.com')
    expect(res.body.data.user).not.toHaveProperty('passwordHash')
  })

  it('returns 409 for duplicate email', async () => {
    await api.post('/api/auth/register').send({ name: 'A', email: 'a@test.com', password: 'pass1234' })
    const res = await api.post('/api/auth/register').send({ name: 'A', email: 'a@test.com', password: 'pass1234' })
    expect(res.status).toBe(409)
  })

  it('returns 400 for invalid email', async () => {
    const res = await api.post('/api/auth/register').send({ name: 'A', email: 'notanemail', password: 'pass1234' })
    expect(res.status).toBe(400)
  })

  it('returns 400 for password shorter than 8 chars', async () => {
    const res = await api.post('/api/auth/register').send({ name: 'A', email: 'a@test.com', password: 'short' })
    expect(res.status).toBe(400)
  })
})

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await api.post('/api/auth/register').send({ name: 'Bob', email: 'bob@test.com', password: 'pass5678' })
  })

  it('returns tokens on valid credentials', async () => {
    const res = await api.post('/api/auth/login').send({ email: 'bob@test.com', password: 'pass5678' })
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveProperty('accessToken')
    expect(res.body.data).toHaveProperty('refreshToken')
  })

  it('returns 401 on wrong password', async () => {
    const res = await api.post('/api/auth/login').send({ email: 'bob@test.com', password: 'wrongpass' })
    expect(res.status).toBe(401)
  })

  it('returns 401 on non-existent email', async () => {
    const res = await api.post('/api/auth/login').send({ email: 'nobody@test.com', password: 'pass5678' })
    expect(res.status).toBe(401)
  })
})

describe('POST /api/auth/refresh', () => {
  it('returns new token pair and rotates refresh token', async () => {
    const reg = await api.post('/api/auth/register').send({ name: 'C', email: 'c@test.com', password: 'pass0000' })
    const { refreshToken } = reg.body.data
    const res = await api.post('/api/auth/refresh').send({ refreshToken })
    expect(res.status).toBe(200)
    expect(res.body.data.refreshToken).not.toBe(refreshToken) // rotated
    expect(res.body.data).toHaveProperty('accessToken')
  })

  it('returns 401 for reused (revoked) refresh token', async () => {
    const reg = await api.post('/api/auth/register').send({ name: 'D', email: 'd@test.com', password: 'pass0000' })
    const { refreshToken } = reg.body.data
    await api.post('/api/auth/refresh').send({ refreshToken }) // first use
    const res = await api.post('/api/auth/refresh').send({ refreshToken }) // reuse
    expect(res.status).toBe(401)
  })

  it('returns 401 for non-existent token', async () => {
    const res = await api.post('/api/auth/refresh').send({ refreshToken: 'fake-token-that-does-not-exist' })
    expect(res.status).toBe(401)
  })
})

describe('POST /api/auth/logout', () => {
  it('revokes the refresh token', async () => {
    const reg = await api.post('/api/auth/register').send({ name: 'E', email: 'e@test.com', password: 'pass0000' })
    const { accessToken, refreshToken } = reg.body.data
    await api.post('/api/auth/logout').set('Authorization', `Bearer ${accessToken}`).send({ refreshToken })
    const res = await api.post('/api/auth/refresh').send({ refreshToken })
    expect(res.status).toBe(401) // token was revoked
  })
})

describe('GET /api/auth/me', () => {
  it('returns user when authenticated', async () => {
    const reg = await api.post('/api/auth/register').send({ name: 'F', email: 'f@test.com', password: 'pass0000' })
    const { accessToken } = reg.body.data
    const res = await api.get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.data.user.email).toBe('f@test.com')
  })

  it('returns 401 without token', async () => {
    const res = await api.get('/api/auth/me')
    expect(res.status).toBe(401)
  })

  it('returns 401 with invalid token', async () => {
    const res = await api.get('/api/auth/me').set('Authorization', 'Bearer invalid.token.here')
    expect(res.status).toBe(401)
  })
})
