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

// Helper: create a medicine directly in the test DB
async function seedMedicine(overrides: { name?: string; dosage?: string; times?: string[]; active?: boolean } = {}) {
  return testPrisma.medicine.create({
    data: {
      userId,
      name: overrides.name ?? 'Aspirin',
      dosage: overrides.dosage,
      times: overrides.times ?? ['08:00'],
      active: overrides.active ?? true,
    },
  })
}

// Helper: create a dose log directly in the test DB
async function seedDoseLog(medicineId: string, overrides: { status?: 'PENDING' | 'TAKEN' | 'SKIPPED'; scheduledAt?: Date } = {}) {
  const scheduledAt = overrides.scheduledAt ?? new Date()
  return testPrisma.doseLog.create({
    data: {
      medicineId,
      userId,
      scheduledAt,
      status: overrides.status ?? 'PENDING',
    },
  })
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

describe('Auth: unauthenticated requests', () => {
  it('GET /api/medicines returns 401', async () => {
    const res = await api.get('/api/medicines')
    expect(res.status).toBe(401)
  })

  it('POST /api/medicines returns 401', async () => {
    const res = await api.post('/api/medicines').send({ name: 'Aspirin', times: ['08:00'] })
    expect(res.status).toBe(401)
  })

  it('PATCH /api/medicines/:id returns 401', async () => {
    const res = await api.patch('/api/medicines/some-id').send({ name: 'Updated' })
    expect(res.status).toBe(401)
  })

  it('DELETE /api/medicines/:id returns 401', async () => {
    const res = await api.delete('/api/medicines/some-id')
    expect(res.status).toBe(401)
  })

  it('GET /api/medicines/doses/today returns 401', async () => {
    const res = await api.get('/api/medicines/doses/today')
    expect(res.status).toBe(401)
  })

  it('PATCH /api/medicines/doses/:id returns 401', async () => {
    const res = await api.patch('/api/medicines/doses/some-id').send({ status: 'TAKEN' })
    expect(res.status).toBe(401)
  })

  it('GET /api/medicines/:id/history returns 401', async () => {
    const res = await api.get('/api/medicines/some-id/history')
    expect(res.status).toBe(401)
  })
})

// ─── GET /api/medicines ────────────────────────────────────────────────────────

describe('GET /api/medicines', () => {
  it('returns empty array when no medicines exist', async () => {
    const res = await api.get('/api/medicines').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.medicines).toHaveLength(0)
  })

  it('returns medicines after creating some', async () => {
    await seedMedicine({ name: 'Aspirin' })
    await seedMedicine({ name: 'Ibuprofen', times: ['09:00', '21:00'] })
    const res = await api.get('/api/medicines').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.medicines).toHaveLength(2)
    const names = res.body.data.medicines.map((m: { name: string }) => m.name)
    expect(names).toContain('Aspirin')
    expect(names).toContain('Ibuprofen')
  })

  it('does not return medicines belonging to another user', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    await testPrisma.medicine.create({
      data: { userId: otherAuth.userId, name: 'OtherMed', times: ['10:00'] },
    })
    const res = await api.get('/api/medicines').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.medicines).toHaveLength(0)
  })
})

// ─── POST /api/medicines ───────────────────────────────────────────────────────

describe('POST /api/medicines', () => {
  it('creates a medicine with valid data (201)', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Metformin', dosage: '500mg', times: ['08:00', '20:00'] })
    expect(res.status).toBe(201)
    expect(res.body.data.medicine.name).toBe('Metformin')
    expect(res.body.data.medicine.dosage).toBe('500mg')
    expect(res.body.data.medicine.times).toEqual(['08:00', '20:00'])
    expect(res.body.data.medicine.active).toBe(true)
  })

  it('creates a medicine without optional dosage', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Vitamin C', times: ['09:00'] })
    expect(res.status).toBe(201)
    expect(res.body.data.medicine.name).toBe('Vitamin C')
    expect(res.body.data.medicine.dosage).toBeNull()
  })

  it('returns 400 when name is missing', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ times: ['08:00'] })
    expect(res.status).toBe(400)
  })

  it('returns 400 when times is missing', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aspirin' })
    expect(res.status).toBe(400)
  })

  it('returns 400 when times is empty array', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aspirin', times: [] })
    expect(res.status).toBe(400)
  })

  it('returns 400 when times has more than 4 entries', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aspirin', times: ['06:00', '09:00', '12:00', '15:00', '18:00'] })
    expect(res.status).toBe(400)
  })

  it('returns 400 when times contains invalid format', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aspirin', times: ['8am', '9pm'] })
    expect(res.status).toBe(400)
  })

  it('returns 400 when times format is H:mm instead of HH:mm', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aspirin', times: ['8:00'] })
    expect(res.status).toBe(400)
  })
})

// ─── PATCH /api/medicines/:id ──────────────────────────────────────────────────

describe('PATCH /api/medicines/:id', () => {
  it('updates name and dosage', async () => {
    const medicine = await seedMedicine({ name: 'Old Name', dosage: '100mg' })
    const res = await api.patch(`/api/medicines/${medicine.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New Name', dosage: '200mg' })
    expect(res.status).toBe(200)
    expect(res.body.data.medicine.name).toBe('New Name')
    expect(res.body.data.medicine.dosage).toBe('200mg')
  })

  it('updates times', async () => {
    const medicine = await seedMedicine({ times: ['08:00'] })
    const res = await api.patch(`/api/medicines/${medicine.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ times: ['09:00', '21:00'] })
    expect(res.status).toBe(200)
    expect(res.body.data.medicine.times).toEqual(['09:00', '21:00'])
  })

  it('updates active flag', async () => {
    const medicine = await seedMedicine({ active: true })
    const res = await api.patch(`/api/medicines/${medicine.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ active: false })
    expect(res.status).toBe(200)
    expect(res.body.data.medicine.active).toBe(false)
  })

  it('returns 404 for non-existent medicine', async () => {
    const res = await api.patch('/api/medicines/nonexistent-id')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated' })
    expect(res.status).toBe(404)
  })

  it('returns 404 when trying to update another user\'s medicine', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const otherMedicine = await testPrisma.medicine.create({
      data: { userId: otherAuth.userId, name: 'Other Med', times: ['10:00'] },
    })
    const res = await api.patch(`/api/medicines/${otherMedicine.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Hacked' })
    expect(res.status).toBe(404)
  })
})

// ─── DELETE /api/medicines/:id ─────────────────────────────────────────────────

describe('DELETE /api/medicines/:id', () => {
  it('deletes a medicine (204)', async () => {
    const medicine = await seedMedicine()
    const res = await api.delete(`/api/medicines/${medicine.id}`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(204)
    const check = await api.get('/api/medicines').set('Authorization', `Bearer ${token}`)
    expect(check.body.data.medicines).toHaveLength(0)
  })

  it('returns 404 for non-existent medicine', async () => {
    const res = await api.delete('/api/medicines/nonexistent-id')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(404)
  })

  it('returns 404 when trying to delete another user\'s medicine', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const otherMedicine = await testPrisma.medicine.create({
      data: { userId: otherAuth.userId, name: 'Other Med', times: ['10:00'] },
    })
    const res = await api.delete(`/api/medicines/${otherMedicine.id}`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(404)
  })
})

// ─── GET /api/medicines/doses/today ───────────────────────────────────────────

describe('GET /api/medicines/doses/today', () => {
  it('returns empty array when no dose logs exist', async () => {
    const res = await api.get('/api/medicines/doses/today')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.doses).toHaveLength(0)
  })

  it('returns today\'s dose logs', async () => {
    const medicine = await seedMedicine({ name: 'Aspirin' })
    await seedDoseLog(medicine.id, { status: 'PENDING', scheduledAt: new Date() })
    const res = await api.get('/api/medicines/doses/today')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.doses).toHaveLength(1)
    expect(res.body.data.doses[0].medicineName).toBe('Aspirin')
    expect(res.body.data.doses[0].status).toBe('PENDING')
  })

  it('does not return yesterday\'s dose logs', async () => {
    const medicine = await seedMedicine()
    const yesterday = new Date(Date.now() - 25 * 60 * 60 * 1000) // 25 hours ago
    await seedDoseLog(medicine.id, { scheduledAt: yesterday })
    const res = await api.get('/api/medicines/doses/today')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.doses).toHaveLength(0)
  })

  it('does not return dose logs belonging to another user', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const otherMedicine = await testPrisma.medicine.create({
      data: { userId: otherAuth.userId, name: 'Other Med', times: ['10:00'] },
    })
    await testPrisma.doseLog.create({
      data: { medicineId: otherMedicine.id, userId: otherAuth.userId, scheduledAt: new Date(), status: 'PENDING' },
    })
    const res = await api.get('/api/medicines/doses/today')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.doses).toHaveLength(0)
  })
})

// ─── PATCH /api/medicines/doses/:id ───────────────────────────────────────────

describe('PATCH /api/medicines/doses/:id', () => {
  it('marks a dose as TAKEN', async () => {
    const medicine = await seedMedicine()
    const doseLog = await seedDoseLog(medicine.id, { status: 'PENDING' })
    const res = await api.patch(`/api/medicines/doses/${doseLog.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'TAKEN' })
    expect(res.status).toBe(200)
    expect(res.body.data.dose.status).toBe('TAKEN')
    expect(res.body.data.dose.loggedAt).not.toBeNull()
  })

  it('marks a dose as SKIPPED', async () => {
    const medicine = await seedMedicine()
    const doseLog = await seedDoseLog(medicine.id, { status: 'PENDING' })
    const res = await api.patch(`/api/medicines/doses/${doseLog.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED' })
    expect(res.status).toBe(200)
    expect(res.body.data.dose.status).toBe('SKIPPED')
  })

  it('returns 400 for invalid status (PENDING not allowed)', async () => {
    const medicine = await seedMedicine()
    const doseLog = await seedDoseLog(medicine.id)
    const res = await api.patch(`/api/medicines/doses/${doseLog.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'PENDING' })
    expect(res.status).toBe(400)
  })

  it('returns 400 for invalid status value', async () => {
    const medicine = await seedMedicine()
    const doseLog = await seedDoseLog(medicine.id)
    const res = await api.patch(`/api/medicines/doses/${doseLog.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'INVALID' })
    expect(res.status).toBe(400)
  })

  it('returns 400 when status is missing', async () => {
    const medicine = await seedMedicine()
    const doseLog = await seedDoseLog(medicine.id)
    const res = await api.patch(`/api/medicines/doses/${doseLog.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
    expect(res.status).toBe(400)
  })

  it('returns 404 for non-existent dose log', async () => {
    const res = await api.patch('/api/medicines/doses/nonexistent-id')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'TAKEN' })
    expect(res.status).toBe(404)
  })

  it('returns 404 for dose log belonging to another user', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const otherMedicine = await testPrisma.medicine.create({
      data: { userId: otherAuth.userId, name: 'Other Med', times: ['10:00'] },
    })
    const otherDoseLog = await testPrisma.doseLog.create({
      data: { medicineId: otherMedicine.id, userId: otherAuth.userId, scheduledAt: new Date(), status: 'PENDING' },
    })
    const res = await api.patch(`/api/medicines/doses/${otherDoseLog.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'TAKEN' })
    expect(res.status).toBe(404)
  })
})

// ─── GET /api/medicines/:id/history ───────────────────────────────────────────

describe('GET /api/medicines/:id/history', () => {
  it('returns empty array when no dose logs exist', async () => {
    const medicine = await seedMedicine()
    const res = await api.get(`/api/medicines/${medicine.id}/history`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.logs).toHaveLength(0)
  })

  it('returns dose history for a medicine', async () => {
    const medicine = await seedMedicine({ name: 'Aspirin' })
    await seedDoseLog(medicine.id, { status: 'TAKEN', scheduledAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) })
    await seedDoseLog(medicine.id, { status: 'SKIPPED', scheduledAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) })
    const res = await api.get(`/api/medicines/${medicine.id}/history`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.logs).toHaveLength(2)
    expect(res.body.data.logs[0].medicineName).toBe('Aspirin')
  })

  it('respects ?days= query param — only returns logs within range', async () => {
    const medicine = await seedMedicine()
    // Log within 3 days
    await seedDoseLog(medicine.id, { scheduledAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) })
    // Log outside 3 days (5 days ago)
    await seedDoseLog(medicine.id, { scheduledAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) })
    const res = await api.get(`/api/medicines/${medicine.id}/history?days=3`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.logs).toHaveLength(1)
  })

  it('returns 404 for non-existent medicine', async () => {
    const res = await api.get('/api/medicines/nonexistent-id/history')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(404)
  })

  it('returns 404 for medicine belonging to another user', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const otherMedicine = await testPrisma.medicine.create({
      data: { userId: otherAuth.userId, name: 'Other Med', times: ['10:00'] },
    })
    const res = await api.get(`/api/medicines/${otherMedicine.id}/history`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(404)
  })

  it('returns 400 for invalid days value (0)', async () => {
    const medicine = await seedMedicine()
    const res = await api.get(`/api/medicines/${medicine.id}/history?days=0`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(400)
  })

  it('returns 400 for invalid days value (greater than 365)', async () => {
    const medicine = await seedMedicine()
    const res = await api.get(`/api/medicines/${medicine.id}/history?days=366`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(400)
  })
})
