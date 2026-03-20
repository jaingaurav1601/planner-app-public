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

describe('POST /api/caregivers/invite', () => {
  it('returns 401 without auth', async () => {
    const res = await api.post('/api/caregivers/invite').send({ email: 'dependent@test.com' })
    expect(res.status).toBe(401)
  })

  it('creates a pending invite', async () => {
    const res = await api
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ email: 'dependent@test.com' })
    expect(res.status).toBe(201)

    const invite = await testPrisma.caregiverInvite.findFirst({
      where: { caregiverId, email: 'dependent@test.com' },
    })
    expect(invite).not.toBeNull()
    expect(invite!.accepted).toBe(false)
  })

  it('rejects self-invite', async () => {
    const res = await api
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ email: 'caregiver@test.com' })
    expect(res.status).toBe(400)
  })

  it('resends (updates token) if pending invite exists', async () => {
    await api
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ email: 'dependent@test.com' })

    const first = await testPrisma.caregiverInvite.findFirst({
      where: { caregiverId, email: 'dependent@test.com' },
    })

    await api
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ email: 'dependent@test.com' })

    const all = await testPrisma.caregiverInvite.findMany({
      where: { caregiverId, email: 'dependent@test.com' },
    })
    expect(all).toHaveLength(1)
    expect(all[0].token).not.toBe(first!.token)
  })

  it('returns 409 if active link already exists', async () => {
    await testPrisma.caregiverLink.create({
      data: { caregiverId, dependentId, status: 'ACTIVE' },
    })
    const res = await api
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ email: 'dependent@test.com' })
    expect(res.status).toBe(409)
  })
})

describe('POST /api/caregivers/accept/:token', () => {
  let token: string

  beforeEach(async () => {
    const invite = await testPrisma.caregiverInvite.create({
      data: {
        caregiverId,
        email: 'dependent@test.com',
        token: 'test-token-abc123',
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      },
    })
    token = invite.token
  })

  it('accepts invite and creates ACTIVE link atomically', async () => {
    const res = await api
      .post(`/api/caregivers/accept/${token}`)
      .set('Authorization', `Bearer ${dependentToken}`)
    expect(res.status).toBe(200)

    const invite = await testPrisma.caregiverInvite.findUnique({ where: { token } })
    expect(invite!.accepted).toBe(true)

    const link = await testPrisma.caregiverLink.findFirst({ where: { caregiverId, dependentId } })
    expect(link!.status).toBe('ACTIVE')
  })

  it('returns 409 on already-accepted token', async () => {
    await api
      .post(`/api/caregivers/accept/${token}`)
      .set('Authorization', `Bearer ${dependentToken}`)

    const res = await api
      .post(`/api/caregivers/accept/${token}`)
      .set('Authorization', `Bearer ${dependentToken}`)
    expect(res.status).toBe(409)
  })

  it('returns 403 on email mismatch', async () => {
    await createTestUser({ name: 'Other', email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')

    const res = await api
      .post(`/api/caregivers/accept/${token}`)
      .set('Authorization', `Bearer ${otherAuth.accessToken}`)
    expect(res.status).toBe(403)
  })

  it('returns 410 on expired token', async () => {
    await testPrisma.caregiverInvite.update({
      where: { token },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    const res = await api
      .post(`/api/caregivers/accept/${token}`)
      .set('Authorization', `Bearer ${dependentToken}`)
    expect(res.status).toBe(410)
  })
})

describe('GET /api/caregivers/links', () => {
  beforeEach(async () => {
    await testPrisma.caregiverLink.create({
      data: { caregiverId, dependentId, status: 'ACTIVE' },
    })
    await testPrisma.caregiverInvite.create({
      data: {
        caregiverId,
        email: 'new@test.com',
        token: 'pending-token',
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      },
    })
  })

  it('returns managing, managedBy, and pendingInvites', async () => {
    const res = await api
      .get('/api/caregivers/links')
      .set('Authorization', `Bearer ${caregiverToken}`)
    expect(res.status).toBe(200)
    expect(res.body.data.managing).toHaveLength(1)
    expect(res.body.data.managing[0].dependent.id).toBe(dependentId)
    expect(res.body.data.managedBy).toHaveLength(0)
    expect(res.body.data.pendingInvites).toHaveLength(1)
  })

  it('returns managedBy from dependent perspective', async () => {
    const res = await api
      .get('/api/caregivers/links')
      .set('Authorization', `Bearer ${dependentToken}`)
    expect(res.status).toBe(200)
    expect(res.body.data.managedBy).toHaveLength(1)
    expect(res.body.data.managedBy[0].caregiver.id).toBe(caregiverId)
  })
})

describe('DELETE /api/caregivers/links/:linkId', () => {
  let linkId: string

  beforeEach(async () => {
    const link = await testPrisma.caregiverLink.create({
      data: { caregiverId, dependentId, status: 'ACTIVE' },
    })
    linkId = link.id
  })

  it('caregiver can revoke their own link', async () => {
    const res = await api
      .delete(`/api/caregivers/links/${linkId}`)
      .set('Authorization', `Bearer ${caregiverToken}`)
    expect(res.status).toBe(200)

    const link = await testPrisma.caregiverLink.findUnique({ where: { id: linkId } })
    expect(link!.status).toBe('REVOKED')
  })

  it('dependent can revoke (leave)', async () => {
    const res = await api
      .delete(`/api/caregivers/links/${linkId}`)
      .set('Authorization', `Bearer ${dependentToken}`)
    expect(res.status).toBe(200)
  })

  it('returns 403 when X-Acting-As header is present', async () => {
    const res = await api
      .delete(`/api/caregivers/links/${linkId}`)
      .set('Authorization', `Bearer ${caregiverToken}`)
      .set('X-Acting-As', dependentId)
    expect(res.status).toBe(403)
  })

  it('returns 403 for unrelated user', async () => {
    await createTestUser({ name: 'Stranger', email: 'stranger@test.com' })
    const strangerAuth = await getAuthToken('stranger@test.com', 'password123')
    const res = await api
      .delete(`/api/caregivers/links/${linkId}`)
      .set('Authorization', `Bearer ${strangerAuth.accessToken}`)
    expect(res.status).toBe(403)
  })
})

describe('actingAs middleware', () => {
  beforeEach(async () => {
    await testPrisma.caregiverLink.create({
      data: { caregiverId, dependentId, status: 'ACTIVE' },
    })
  })

  it('allows caregiver to read dependent tasks via X-Acting-As', async () => {
    const res = await api
      .get('/api/tasks')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .set('X-Acting-As', dependentId)
    expect(res.status).toBe(200)
  })

  it('returns 403 with X-Acting-As pointing to non-linked user', async () => {
    await createTestUser({ name: 'Stranger', email: 'stranger2@test.com' })
    const stranger = await getAuthToken('stranger2@test.com', 'password123')
    const res = await api
      .get('/api/tasks')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .set('X-Acting-As', stranger.userId)
    expect(res.status).toBe(403)
  })

  it('XP accrues to dependent when caregiver completes task via acting-as', async () => {
    const task = await testPrisma.task.create({
      data: {
        title: 'Dep task',
        userId: dependentId,
        status: 'TODO',
      },
    })
    const res = await api
      .patch(`/api/tasks/${task.id}/complete`)
      .set('Authorization', `Bearer ${caregiverToken}`)
      .set('X-Acting-As', dependentId)
    expect(res.status).toBe(200)
    const xpLogs = await testPrisma.xPLog.findMany({ where: { userId: dependentId } })
    expect(xpLogs.length).toBeGreaterThan(0)
    const caregiverXp = await testPrisma.xPLog.findMany({ where: { userId: caregiverId } })
    expect(caregiverXp).toHaveLength(0)
  })

  it('returns 403 when X-Acting-As points to a REVOKED link', async () => {
    await testPrisma.caregiverLink.updateMany({
      where: { caregiverId, dependentId },
      data: { status: 'REVOKED' },
    })
    const res = await api
      .get('/api/tasks')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .set('X-Acting-As', dependentId)
    expect(res.status).toBe(403)
  })
})

describe('re-invite after revoke', () => {
  it('succeeds and reactivates the link', async () => {
    await testPrisma.caregiverLink.create({
      data: { caregiverId, dependentId, status: 'REVOKED' },
    })

    await api
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ email: 'dependent@test.com' })

    const invite = await testPrisma.caregiverInvite.findFirst({
      where: { caregiverId, email: 'dependent@test.com' },
    })
    expect(invite).not.toBeNull()

    const res = await api
      .post(`/api/caregivers/accept/${invite!.token}`)
      .set('Authorization', `Bearer ${dependentToken}`)
    expect(res.status).toBe(200)

    const link = await testPrisma.caregiverLink.findFirst({
      where: { caregiverId, dependentId },
    })
    expect(link!.status).toBe('ACTIVE')
  })
})
