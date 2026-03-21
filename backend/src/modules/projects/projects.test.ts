import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb, testPrisma } from '../../../tests/helpers/testDb'
import { ProjectRole } from '@prisma/client'
import crypto from 'crypto'

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------

let ownerToken: string
let ownerId: string
let memberToken: string
let memberId: string
let viewerToken: string
let viewerId: string
let outsiderToken: string
let outsiderId: string

beforeEach(async () => {
  await resetDb()

  await createTestUser({ name: 'Owner', email: 'owner@test.com' })
  const oAuth = await getAuthToken('owner@test.com', 'password123')
  ownerToken = oAuth.accessToken
  ownerId = oAuth.userId

  await createTestUser({ name: 'Member', email: 'member@test.com' })
  const mAuth = await getAuthToken('member@test.com', 'password123')
  memberToken = mAuth.accessToken
  memberId = mAuth.userId

  await createTestUser({ name: 'Viewer', email: 'viewer@test.com' })
  const vAuth = await getAuthToken('viewer@test.com', 'password123')
  viewerToken = vAuth.accessToken
  viewerId = vAuth.userId

  await createTestUser({ name: 'Outsider', email: 'outsider@test.com' })
  const outAuth = await getAuthToken('outsider@test.com', 'password123')
  outsiderToken = outAuth.accessToken
  outsiderId = outAuth.userId
})

afterAll(async () => {
  await disconnectTestDb()
})

// ---------------------------------------------------------------------------
// Helpers: seed test data directly via DB (routes don't exist yet)
// ---------------------------------------------------------------------------

async function seedProject(options: {
  name?: string
  description?: string
  ownerId: string
  members?: Array<{ userId: string; role: ProjectRole }>
}) {
  return testPrisma.project.create({
    data: {
      name: options.name ?? 'Test Project',
      description: options.description,
      createdById: options.ownerId,
      members: {
        create: [
          { userId: options.ownerId, role: ProjectRole.OWNER },
          ...(options.members ?? []).map((m) => ({ userId: m.userId, role: m.role })),
        ],
      },
    },
  })
}

async function seedInvite(options: {
  projectId: string
  invitedBy: string
  email: string
  role?: ProjectRole
  expiresAt?: Date
}) {
  return testPrisma.projectInvite.create({
    data: {
      projectId: options.projectId,
      invitedBy: options.invitedBy,
      email: options.email,
      role: options.role ?? ProjectRole.MEMBER,
      token: crypto.randomBytes(32).toString('hex'),
      expiresAt: options.expiresAt ?? new Date(Date.now() + 1000 * 60 * 60 * 24),
      accepted: false,
    },
  })
}

// ===========================================================================
// Suite: Projects CRUD
// ===========================================================================

describe('POST /api/projects', () => {
  it('creates project with name and optional description, returns 201 with project + role=OWNER', async () => {
    const res = await api
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'My Project', description: 'A test project' })

    expect(res.status).toBe(201)
    expect(res.body.data.project.name).toBe('My Project')
    expect(res.body.data.project.description).toBe('A test project')
    expect(res.body.data.role).toBe('OWNER')
  })

  it('creates project without description', async () => {
    const res = await api
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Minimal Project' })

    expect(res.status).toBe(201)
    expect(res.body.data.project.name).toBe('Minimal Project')
  })

  it('returns 400 if name is missing', async () => {
    const res = await api
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ description: 'No name here' })

    expect(res.status).toBe(400)
  })

  it('returns 401 if not authenticated', async () => {
    const res = await api.post('/api/projects').send({ name: 'Anon Project' })
    expect(res.status).toBe(401)
  })
})

describe('GET /api/projects', () => {
  it('returns projects where user is OWNER', async () => {
    await seedProject({ name: 'Owner Project', ownerId })

    const res = await api.get('/api/projects').set('Authorization', `Bearer ${ownerToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.projects.some((p: any) => p.name === 'Owner Project')).toBe(true)
  })

  it('returns projects where user is MEMBER', async () => {
    await seedProject({
      name: 'Shared Project',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const res = await api.get('/api/projects').set('Authorization', `Bearer ${memberToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.projects.some((p: any) => p.name === 'Shared Project')).toBe(true)
  })

  it('does NOT return projects the user is not a member of', async () => {
    await seedProject({ name: 'Private Project', ownerId })

    const res = await api.get('/api/projects').set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.projects.some((p: any) => p.name === 'Private Project')).toBe(false)
  })

  it('returns 401 if not authenticated', async () => {
    const res = await api.get('/api/projects')
    expect(res.status).toBe(401)
  })
})

describe('GET /api/projects/:id', () => {
  it('returns project with members array when user is a member', async () => {
    const project = await seedProject({
      name: 'Detail Project',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const res = await api
      .get(`/api/projects/${project.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.project.id).toBe(project.id)
    expect(Array.isArray(res.body.data.project.members)).toBe(true)
    expect(res.body.data.project.members.length).toBeGreaterThanOrEqual(2)
  })

  it('returns 403 if user is not a member', async () => {
    const project = await seedProject({ name: 'Secret Project', ownerId })

    const res = await api
      .get(`/api/projects/${project.id}`)
      .set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(403)
  })

  it('returns 401 if not authenticated', async () => {
    const project = await seedProject({ name: 'Auth Project', ownerId })
    const res = await api.get(`/api/projects/${project.id}`)
    expect(res.status).toBe(401)
  })
})

describe('PATCH /api/projects/:id', () => {
  it('updates name/description when called by OWNER', async () => {
    const project = await seedProject({ name: 'Old Name', ownerId })

    const res = await api
      .patch(`/api/projects/${project.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'New Name', description: 'Updated desc' })

    expect(res.status).toBe(200)
    expect(res.body.data.project.name).toBe('New Name')
    expect(res.body.data.project.description).toBe('Updated desc')
  })

  it('returns 403 when called by MEMBER', async () => {
    const project = await seedProject({
      name: 'Protected',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const res = await api
      .patch(`/api/projects/${project.id}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ name: 'Hijacked' })

    expect(res.status).toBe(403)
  })

  it('returns 403 when called by VIEWER', async () => {
    const project = await seedProject({
      name: 'Protected',
      ownerId,
      members: [{ userId: viewerId, role: ProjectRole.VIEWER }],
    })

    const res = await api
      .patch(`/api/projects/${project.id}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Hijacked' })

    expect(res.status).toBe(403)
  })

  it('returns 401 if not authenticated', async () => {
    const project = await seedProject({ name: 'Auth Guard', ownerId })
    const res = await api.patch(`/api/projects/${project.id}`).send({ name: 'No Auth' })
    expect(res.status).toBe(401)
  })
})

describe('DELETE /api/projects/:id', () => {
  it('deletes project and cascades members when called by OWNER', async () => {
    const project = await seedProject({
      name: 'To Delete',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const res = await api
      .delete(`/api/projects/${project.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)

    expect(res.status).toBe(200)

    const deletedProject = await testPrisma.project.findUnique({ where: { id: project.id } })
    expect(deletedProject).toBeNull()

    const remainingMembers = await testPrisma.projectMember.findMany({
      where: { projectId: project.id },
    })
    expect(remainingMembers).toHaveLength(0)
  })

  it('returns 403 when called by MEMBER', async () => {
    const project = await seedProject({
      name: 'Protected Delete',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const res = await api
      .delete(`/api/projects/${project.id}`)
      .set('Authorization', `Bearer ${memberToken}`)

    expect(res.status).toBe(403)
  })

  it('returns 401 if not authenticated', async () => {
    const project = await seedProject({ name: 'Auth Delete', ownerId })
    const res = await api.delete(`/api/projects/${project.id}`)
    expect(res.status).toBe(401)
  })
})

// ===========================================================================
// Suite: Project Members
// ===========================================================================

describe('GET /api/projects/:id/members', () => {
  it('returns members with role for any project member', async () => {
    const project = await seedProject({
      name: 'Members List',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const res = await api
      .get(`/api/projects/${project.id}/members`)
      .set('Authorization', `Bearer ${memberToken}`)

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.data.members)).toBe(true)
    expect(res.body.data.members.length).toBeGreaterThanOrEqual(2)
    expect(res.body.data.members.some((m: any) => m.role === 'OWNER')).toBe(true)
    expect(res.body.data.members.some((m: any) => m.role === 'MEMBER')).toBe(true)
  })

  it('returns 403 for non-member', async () => {
    const project = await seedProject({ name: 'Members Forbidden', ownerId })

    const res = await api
      .get(`/api/projects/${project.id}/members`)
      .set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(403)
  })
})

describe('PATCH /api/projects/:id/members/:memberId', () => {
  it('updates role from MEMBER to VIEWER when called by OWNER', async () => {
    const project = await seedProject({
      name: 'Role Update',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const membership = await testPrisma.projectMember.findFirstOrThrow({
      where: { projectId: project.id, userId: memberId },
    })

    const res = await api
      .patch(`/api/projects/${project.id}/members/${membership.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'VIEWER' })

    expect(res.status).toBe(200)
    expect(res.body.data.member.role).toBe('VIEWER')
  })

  it('returns 403 when called by MEMBER', async () => {
    const project = await seedProject({
      name: 'Role Guard',
      ownerId,
      members: [
        { userId: memberId, role: ProjectRole.MEMBER },
        { userId: viewerId, role: ProjectRole.VIEWER },
      ],
    })

    const viewerMembership = await testPrisma.projectMember.findFirstOrThrow({
      where: { projectId: project.id, userId: viewerId },
    })

    const res = await api
      .patch(`/api/projects/${project.id}/members/${viewerMembership.id}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ role: 'MEMBER' })

    expect(res.status).toBe(403)
  })
})

describe('DELETE /api/projects/:id/members/:memberId', () => {
  it('removes member from project when called by OWNER', async () => {
    const project = await seedProject({
      name: 'Remove Member',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const membership = await testPrisma.projectMember.findFirstOrThrow({
      where: { projectId: project.id, userId: memberId },
    })

    const res = await api
      .delete(`/api/projects/${project.id}/members/${membership.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)

    expect(res.status).toBe(200)

    const removed = await testPrisma.projectMember.findUnique({ where: { id: membership.id } })
    expect(removed).toBeNull()
  })

  it('returns 403 when called by MEMBER', async () => {
    const project = await seedProject({
      name: 'Remove Guard',
      ownerId,
      members: [
        { userId: memberId, role: ProjectRole.MEMBER },
        { userId: viewerId, role: ProjectRole.VIEWER },
      ],
    })

    const viewerMembership = await testPrisma.projectMember.findFirstOrThrow({
      where: { projectId: project.id, userId: viewerId },
    })

    const res = await api
      .delete(`/api/projects/${project.id}/members/${viewerMembership.id}`)
      .set('Authorization', `Bearer ${memberToken}`)

    expect(res.status).toBe(403)
  })

  it('returns 400 if owner tries to remove themselves', async () => {
    const project = await seedProject({ name: 'Self Remove', ownerId })

    const ownerMembership = await testPrisma.projectMember.findFirstOrThrow({
      where: { projectId: project.id, userId: ownerId },
    })

    const res = await api
      .delete(`/api/projects/${project.id}/members/${ownerMembership.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)

    expect(res.status).toBe(400)
  })
})

// ===========================================================================
// Suite: Project Invites
// ===========================================================================

describe('POST /api/projects/:id/invite', () => {
  it('returns 201 with token when OWNER invites valid email with valid role', async () => {
    const project = await seedProject({ name: 'Invite Project', ownerId })

    const res = await api
      .post(`/api/projects/${project.id}/invite`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'newuser@test.com', role: 'MEMBER' })

    expect(res.status).toBe(201)
    expect(res.body.data.invite).toBeDefined()
    expect(res.body.data.invite.token).toBeDefined()
    expect(res.body.data.invite.email).toBe('newuser@test.com')
  })

  it('returns 409 if the invited user is already a member', async () => {
    const project = await seedProject({
      name: 'Already Member',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    const res = await api
      .post(`/api/projects/${project.id}/invite`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'member@test.com', role: 'VIEWER' })

    expect(res.status).toBe(409)
  })

  it('returns 403 when called by VIEWER', async () => {
    const project = await seedProject({
      name: 'Viewer Invite',
      ownerId,
      members: [{ userId: viewerId, role: ProjectRole.VIEWER }],
    })

    const res = await api
      .post(`/api/projects/${project.id}/invite`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ email: 'newuser@test.com', role: 'MEMBER' })

    expect(res.status).toBe(403)
  })
})

describe('POST /api/project-invites/accept/:token', () => {
  it('adds user as project member with the correct role', async () => {
    const project = await seedProject({ name: 'Accept Invite', ownerId })
    const invite = await seedInvite({
      projectId: project.id,
      invitedBy: ownerId,
      email: 'outsider@test.com',
      role: ProjectRole.MEMBER,
    })

    const res = await api
      .post(`/api/project-invites/accept/${invite.token}`)
      .set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(200)

    const membership = await testPrisma.projectMember.findFirst({
      where: { projectId: project.id, userId: outsiderId },
    })
    expect(membership).not.toBeNull()
    expect(membership?.role).toBe(ProjectRole.MEMBER)
  })

  it('returns 400 for an invalid token', async () => {
    const res = await api
      .post('/api/project-invites/accept/totally-invalid-token-xyz')
      .set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(400)
  })

  it('returns 400 for an expired token', async () => {
    const project = await seedProject({ name: 'Expired Invite', ownerId })
    const expiredInvite = await seedInvite({
      projectId: project.id,
      invitedBy: ownerId,
      email: 'outsider@test.com',
      role: ProjectRole.MEMBER,
      expiresAt: new Date(Date.now() - 1000),
    })

    const res = await api
      .post(`/api/project-invites/accept/${expiredInvite.token}`)
      .set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(400)
  })

  it('returns 409 if user is already a member', async () => {
    const project = await seedProject({
      name: 'Already Joined',
      ownerId,
      members: [{ userId: outsiderId, role: ProjectRole.MEMBER }],
    })
    const invite = await seedInvite({
      projectId: project.id,
      invitedBy: ownerId,
      email: 'outsider@test.com',
      role: ProjectRole.MEMBER,
    })

    const res = await api
      .post(`/api/project-invites/accept/${invite.token}`)
      .set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(409)
  })
})

// ===========================================================================
// Suite: Task Project Integration
// ===========================================================================

describe('GET /api/tasks — project task integration', () => {
  it('returns personal tasks (projectId=null) for authenticated user', async () => {
    await api
      .post('/api/tasks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Personal Task' })

    const res = await api.get('/api/tasks').set('Authorization', `Bearer ${ownerToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.tasks.some((t: any) => t.title === 'Personal Task')).toBe(true)
  })

  it('returns project tasks assigned to the user', async () => {
    const project = await seedProject({
      name: 'Task Project',
      ownerId,
      members: [{ userId: memberId, role: ProjectRole.MEMBER }],
    })

    await testPrisma.task.create({
      data: {
        title: 'Assigned Project Task',
        userId: ownerId,
        projectId: project.id,
        assigneeId: memberId,
      },
    })

    const res = await api.get('/api/tasks').set('Authorization', `Bearer ${memberToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.tasks.some((t: any) => t.title === 'Assigned Project Task')).toBe(true)
  })

  it('does NOT return project tasks where user is not the assignee or a project member', async () => {
    const project = await seedProject({ name: 'Exclusive Project', ownerId })

    await testPrisma.task.create({
      data: {
        title: 'Exclusive Project Task',
        userId: ownerId,
        projectId: project.id,
        assigneeId: ownerId,
      },
    })

    const res = await api.get('/api/tasks').set('Authorization', `Bearer ${outsiderToken}`)

    expect(res.status).toBe(200)
    expect(res.body.data.tasks.some((t: any) => t.title === 'Exclusive Project Task')).toBe(false)
  })
})
