import request from 'supertest'
import app from '../../src/app'
import { testPrisma } from './testDb'
import bcrypt from 'bcryptjs'

export const api = request(app)

export interface TestUser {
  id: string
  email: string
  name: string
}

export async function createTestUser(overrides: {
  name?: string
  email?: string
  password?: string
} = {}): Promise<TestUser> {
  const { name = 'Test User', email = 'test@example.com', password = 'password123' } = overrides
  const user = await testPrisma.user.create({
    data: {
      name,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      streak: { create: {} },
    },
    select: { id: true, email: true, name: true },
  })
  return user
}

export async function getAuthToken(email = 'test@example.com', password = 'password123'): Promise<{
  accessToken: string
  refreshToken: string
  userId: string
}> {
  const res = await api.post('/api/auth/login').send({ email, password })
  if (res.status !== 200) {
    throw new Error(`Login failed: ${JSON.stringify(res.body)}`)
  }
  return {
    accessToken: res.body.data.accessToken,
    refreshToken: res.body.data.refreshToken,
    userId: res.body.data.user.id,
  }
}
