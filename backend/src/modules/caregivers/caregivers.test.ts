import { describe, it, expect, beforeEach, afterAll } from '@jest/globals'
import { resetDb, testPrisma, disconnectTestDb } from '../../../tests/helpers/testDb'
import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'

let caregiverToken: string
let caregiverId: string
let dependentToken: string
let dependentId: string

beforeEach(async () => {
  await resetDb()
  await createTestUser({ name: 'Caregiver', email: 'caregiver@test.com' })
  const cAuth = await getAuthToken('caregiver@test.com', 'password123')
  caregiverToken = cAuth.accessToken
  caregiverId = cAuth.userId
  await createTestUser({ name: 'Dependent', email: 'dependent@test.com' })
  const dAuth = await getAuthToken('dependent@test.com', 'password123')
  dependentToken = dAuth.accessToken
  dependentId = dAuth.userId
})

afterAll(disconnectTestDb)

// Guards that authMiddleware sets originalUser. actingAsMiddleware crashes at runtime if it's undefined.
it('authenticated request succeeds (originalUser sanity check)', async () => {
  const res = await api.get('/api/tasks').set('Authorization', `Bearer ${caregiverToken}`)
  expect(res.status).toBe(200)
})
