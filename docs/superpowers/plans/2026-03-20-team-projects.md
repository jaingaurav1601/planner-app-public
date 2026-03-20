# Team Projects — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow small teams (2–5 people) to collaborate on shared projects with task lists, membership, and role-based permissions (OWNER / MEMBER / VIEWER), while assigned tasks also appear in each assignee's personal task list.

**Architecture:** New `Project`, `ProjectMember`, `ProjectInvite` Prisma models. Two nullable fields (`projectId`, `assigneeId`) added to `Task`. A role-enforcement middleware applied to all `/api/projects/:id/*` routes. Invite acceptance lives at `/api/project-invites/accept/:token` (separate prefix to avoid `:id` route collision). The personal task list query is extended to include assigned project tasks. All existing PATCH/DELETE task mutations go through `/api/tasks/:id` with an added project role check when `task.projectId` is set.

**Tech Stack:** Prisma, Express, Zod, Resend (email), React Query, Next.js App Router, TypeScript, shadcn/ui

**Spec:** `docs/superpowers/specs/2026-03-20-team-projects-design.md`

---

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `backend/prisma/schema.prisma` | Modify | Add Project, ProjectMember, ProjectInvite models; add projectId/assigneeId to Task; add User back-relations |
| `backend/src/modules/projects/projects.schema.ts` | Create | Zod schemas for project CRUD, member invite, task creation |
| `backend/src/modules/projects/projects.service.ts` | Create | All project business logic (CRUD, invites, member mgmt, tasks) |
| `backend/src/modules/projects/projects.controller.ts` | Create | HTTP handlers for all project routes |
| `backend/src/modules/projects/projects.router.ts` | Create | Routes under `/api/projects` with role middleware |
| `backend/src/modules/projects/project-invites.router.ts` | Create | Separate router for `/api/project-invites/accept/:token` |
| `backend/src/modules/projects/projects.test.ts` | Create | Integration tests |
| `backend/src/modules/tasks/tasks.service.ts` | Modify | Extend `getTasks` OR clause; add project role check in `updateTask`/`deleteTask` |
| `backend/src/modules/tasks/tasks.schema.ts` | Modify | Add `assigneeId` to update schema |
| `backend/src/services/email.service.ts` | Modify | Add `sendProjectInviteEmail` |
| `backend/src/app.ts` | Modify | Register project-invites router (before projects), then projects router |
| `backend/tests/helpers/testDb.ts` | Modify | Add project models to `resetDb` deletion order |
| `frontend/src/types/task.types.ts` | Modify | Add `projectId?`, `assigneeId?`, `project?` to Task type |
| `frontend/src/types/project.types.ts` | Create | Project, ProjectMember, ProjectInvite TypeScript types |
| `frontend/src/services/projects.service.ts` | Create | API calls for all project endpoints |
| `frontend/src/hooks/useProjects.ts` | Create | React Query hooks for projects |
| `frontend/src/components/tasks/TaskCard.tsx` | Modify | Add project name pill tag |
| `frontend/src/app/(app)/projects/page.tsx` | Create | Projects list page |
| `frontend/src/app/(app)/projects/[id]/page.tsx` | Create | Project detail page (Tasks + Members tabs) |
| `frontend/src/app/(auth)/project-invite/accept/[token]/page.tsx` | Create | Invite acceptance page |
| `frontend/src/components/layout/Sidebar.tsx` | Modify | Add Projects nav link |
| `frontend/src/app/(auth)/register/page.tsx` | Modify | Pass `projectInvite` query param to RegisterForm |
| `frontend/src/components/auth/RegisterForm.tsx` | Modify | Auto-accept project invite after registration |

---

## Task 1: Prisma schema + migration

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add enums and models**

Add new enums after existing enums (before `model User`):

```prisma
enum ProjectRole {
  OWNER
  MEMBER
  VIEWER
}

enum ProjectStatus {
  ACTIVE
  ARCHIVED
}
```

Add new models at the end of the file (after `UserAchievement`):

```prisma
model Project {
  id          String        @id @default(cuid())
  name        String
  description String?
  status      ProjectStatus @default(ACTIVE)
  createdById String
  createdBy   User          @relation("ProjectsCreated", fields: [createdById], references: [id])
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  members     ProjectMember[]
  tasks       Task[]
  invites     ProjectInvite[]
}

model ProjectMember {
  id        String      @id @default(cuid())
  projectId String
  project   Project     @relation(fields: [projectId], references: [id], onDelete: Cascade)
  userId    String
  user      User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  role      ProjectRole @default(MEMBER)
  joinedAt  DateTime    @default(now())

  @@unique([projectId, userId])
  @@index([userId, role])
}

model ProjectInvite {
  id        String      @id @default(cuid())
  projectId String
  project   Project     @relation(fields: [projectId], references: [id], onDelete: Cascade)
  invitedBy String
  inviter   User        @relation("ProjectInvitesSent", fields: [invitedBy], references: [id], onDelete: Cascade)
  email     String
  role      ProjectRole @default(MEMBER)
  token     String      @unique
  expiresAt DateTime
  accepted  Boolean     @default(false)
  createdAt DateTime    @default(now())

  @@index([projectId])
  @@index([projectId, email])
}
```

In `model Task`, add after `isHabitTask Boolean @default(false)`:

```prisma
projectId  String?
project    Project? @relation(fields: [projectId], references: [id], onDelete: Cascade)
assigneeId String?
assignee   User?    @relation("AssignedTasks", fields: [assigneeId], references: [id], onDelete: SetNull)

@@index([projectId])
@@index([assigneeId])
```

**Note:** The two new `@@index` lines go inside the `model Task` block alongside the existing `@@index` lines.

In `model User`, add after `userAchievements UserAchievement[]`:

```prisma
projectMemberships  ProjectMember[]
assignedTasks       Task[]           @relation("AssignedTasks")
projectInvitesSent  ProjectInvite[]  @relation("ProjectInvitesSent")
projectsCreated     Project[]        @relation("ProjectsCreated")
```

- [ ] **Step 2: Run migration**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx prisma migrate dev --name add_projects
```

Expected: Migration file created, Prisma client regenerated.

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(projects): add Project, ProjectMember, ProjectInvite schema + Task.projectId/assigneeId"
```

---

## Task 2: Update testDb + project invite email

**Files:**
- Modify: `backend/tests/helpers/testDb.ts`
- Modify: `backend/src/services/email.service.ts`

- [ ] **Step 1: Add project models to resetDb**

In `backend/tests/helpers/testDb.ts`, add before `await testPrisma.task.deleteMany()`:

```typescript
await testPrisma.projectInvite.deleteMany()
await testPrisma.projectMember.deleteMany()
await testPrisma.project.deleteMany()
```

- [ ] **Step 2: Add sendProjectInviteEmail to email.service.ts**

At the end of `backend/src/services/email.service.ts`, add:

```typescript
/**
 * Sends a project invite email. Transactional — not subject to the daily cap.
 */
export async function sendProjectInviteEmail(
  to: string,
  inviterName: string,
  projectName: string,
  role: string,
  token: string
): Promise<boolean> {
  const frontendUrl = process.env.FRONTEND_URL?.split(',')[0]?.trim() || 'http://localhost:3000'
  const acceptUrl = `${frontendUrl}/project-invite/accept/${token}`
  const registerUrl = `${frontendUrl}/register?projectInvite=${token}`

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `${esc(inviterName)} invited you to join "${esc(projectName)}" on Planner`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="margin-bottom:8px">Project invitation</h2>
        <p style="color:#555">${esc(inviterName)} invited you to join <strong>${esc(projectName)}</strong> as a ${esc(role.toLowerCase())}.</p>
        <p style="color:#555">This link expires in 72 hours.</p>
        <a href="${acceptUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px">Accept invite</a>
        <p style="color:#888;font-size:13px">Don't have an account?
          <a href="${registerUrl}" style="color:#6366f1">Sign up and join</a>
        </p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send project invite email', error)
    return false
  }
  return true
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add backend/tests/helpers/testDb.ts backend/src/services/email.service.ts
git commit -m "feat(projects): update testDb deletion order, add sendProjectInviteEmail"
```

---

## Task 3: Write failing integration tests (TDD — write before implementation)

**Files:**
- Create: `backend/src/modules/projects/projects.test.ts`

Write the full test file now. All tests will fail until Tasks 4–8 are complete. Running them after this task is the TDD "red" step — confirm they fail with "Cannot find module" or route 404 errors, not type errors.

- [ ] **Step 1: Create the test file**

Create `backend/src/modules/projects/projects.test.ts` with the full suite below. The imports and routes do not exist yet — that is expected.

```typescript
import { describe, it, expect, beforeEach, afterAll } from '@jest/globals'
import { resetDb, testPrisma, disconnectTestDb } from '../../../tests/helpers/testDb'
import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'

let ownerToken: string
let ownerId: string
let memberToken: string
let memberId: string
let viewerToken: string
let viewerId: string
let projectId: string

beforeEach(async () => {
  await resetDb()

  await createTestUser({ name: 'Owner', email: 'owner@test.com' })
  const o = await getAuthToken('owner@test.com', 'password123')
  ownerToken = o.accessToken; ownerId = o.userId

  await createTestUser({ name: 'Member', email: 'member@test.com' })
  const m = await getAuthToken('member@test.com', 'password123')
  memberToken = m.accessToken; memberId = m.userId

  await createTestUser({ name: 'Viewer', email: 'viewer@test.com' })
  const v = await getAuthToken('viewer@test.com', 'password123')
  viewerToken = v.accessToken; viewerId = v.userId

  // Create a project and add member + viewer
  const res = await api
    .post('/api/projects')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ name: 'Test Project' })
  projectId = res.body.data.id

  await testPrisma.projectMember.create({ data: { projectId, userId: memberId, role: 'MEMBER' } })
  await testPrisma.projectMember.create({ data: { projectId, userId: viewerId, role: 'VIEWER' } })
})

afterAll(disconnectTestDb)

describe('POST /api/projects', () => {
  it('creates a project and adds creator as OWNER', async () => {
    const res = await api
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'My New Project' })
    expect(res.status).toBe(201)
    const member = await testPrisma.projectMember.findFirst({
      where: { projectId: res.body.data.id, userId: ownerId },
    })
    expect(member!.role).toBe('OWNER')
  })
})

describe('GET /api/projects', () => {
  it('returns projects where caller is a member', async () => {
    const res = await api.get('/api/projects').set('Authorization', `Bearer ${memberToken}`)
    expect(res.status).toBe(200)
    expect(res.body.data.some((p: any) => p.id === projectId)).toBe(true)
  })

  it('excludes ARCHIVED projects by default', async () => {
    await testPrisma.project.update({ where: { id: projectId }, data: { status: 'ARCHIVED' } })
    const res = await api.get('/api/projects').set('Authorization', `Bearer ${ownerToken}`)
    expect(res.body.data.some((p: any) => p.id === projectId)).toBe(false)
  })
})

describe('GET /api/projects/:id', () => {
  it('returns 403 for non-member', async () => {
    await createTestUser({ name: 'Outsider', email: 'out@test.com' })
    const out = await getAuthToken('out@test.com', 'password123')
    const res = await api.get(`/api/projects/${projectId}`).set('Authorization', `Bearer ${out.accessToken}`)
    expect(res.status).toBe(403)
  })

  it('returns pending invites in the response', async () => {
    const token = 'abc123token'
    await testPrisma.projectInvite.create({
      data: {
        projectId,
        invitedBy: ownerId,
        email: 'pending@test.com',
        role: 'MEMBER',
        token,
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      },
    })
    const res = await api.get(`/api/projects/${projectId}`).set('Authorization', `Bearer ${ownerToken}`)
    expect(res.status).toBe(200)
    expect(res.body.data.invites.some((i: any) => i.email === 'pending@test.com')).toBe(true)
  })

  it('excludes expired invites from the response', async () => {
    await testPrisma.projectInvite.create({
      data: {
        projectId,
        invitedBy: ownerId,
        email: 'expired@test.com',
        role: 'MEMBER',
        token: 'expiredtoken',
        expiresAt: new Date(Date.now() - 1000), // already expired
      },
    })
    const res = await api.get(`/api/projects/${projectId}`).set('Authorization', `Bearer ${ownerToken}`)
    expect(res.body.data.invites.some((i: any) => i.email === 'expired@test.com')).toBe(false)
  })
})

describe('PATCH /api/projects/:id', () => {
  it('OWNER can update project', async () => {
    const res = await api
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Updated Name' })
    expect(res.status).toBe(200)
    expect(res.body.data.name).toBe('Updated Name')
  })

  it('MEMBER cannot update project', async () => {
    const res = await api
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ name: 'Hack' })
    expect(res.status).toBe(403)
  })

  it('VIEWER cannot update project', async () => {
    const res = await api
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Hack' })
    expect(res.status).toBe(403)
  })
})

describe('DELETE /api/projects/:id', () => {
  it('OWNER can delete project', async () => {
    const res = await api
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(res.status).toBe(200)
    const project = await testPrisma.project.findUnique({ where: { id: projectId } })
    expect(project).toBeNull()
  })

  it('MEMBER cannot delete project', async () => {
    const res = await api
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${memberToken}`)
    expect(res.status).toBe(403)
  })
})

describe('POST /api/projects/:id/members/invite', () => {
  it('sends invite for new email', async () => {
    const res = await api
      .post(`/api/projects/${projectId}/members/invite`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'new@test.com', role: 'MEMBER' })
    expect(res.status).toBe(201)
    const invite = await testPrisma.projectInvite.findFirst({
      where: { projectId, email: 'new@test.com' },
    })
    expect(invite).not.toBeNull()
  })

  it('returns 409 for already-member email', async () => {
    const res = await api
      .post(`/api/projects/${projectId}/members/invite`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'member@test.com', role: 'MEMBER' })
    expect(res.status).toBe(409)
  })

  it('resends (updates token) if pending invite exists', async () => {
    await api
      .post(`/api/projects/${projectId}/members/invite`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'new@test.com', role: 'MEMBER' })

    const first = await testPrisma.projectInvite.findFirst({
      where: { projectId, email: 'new@test.com' },
    })

    await api
      .post(`/api/projects/${projectId}/members/invite`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'new@test.com', role: 'MEMBER' })

    const all = await testPrisma.projectInvite.findMany({
      where: { projectId, email: 'new@test.com' },
    })
    expect(all).toHaveLength(1)
    expect(all[0].token).not.toBe(first!.token)
  })

  it('creates new invite row for expired (not-pending) invite', async () => {
    // Insert an expired invite
    await testPrisma.projectInvite.create({
      data: {
        projectId,
        invitedBy: ownerId,
        email: 'expired@test.com',
        role: 'MEMBER',
        token: 'oldtoken',
        expiresAt: new Date(Date.now() - 1000), // already expired
      },
    })
    // Invite again — should create a NEW row, not update the expired one
    const res = await api
      .post(`/api/projects/${projectId}/members/invite`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'expired@test.com', role: 'MEMBER' })
    expect(res.status).toBe(201)
    const all = await testPrisma.projectInvite.findMany({
      where: { projectId, email: 'expired@test.com' },
    })
    expect(all).toHaveLength(2) // old expired + new one
  })

  it('MEMBER cannot invite', async () => {
    const res = await api
      .post(`/api/projects/${projectId}/members/invite`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ email: 'x@test.com', role: 'MEMBER' })
    expect(res.status).toBe(403)
  })
})

describe('PATCH /api/projects/:id/members/:userId', () => {
  it('OWNER can change member role', async () => {
    const res = await api
      .patch(`/api/projects/${projectId}/members/${memberId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'VIEWER' })
    expect(res.status).toBe(200)
  })

  it('blocks demoting last OWNER', async () => {
    const res = await api
      .patch(`/api/projects/${projectId}/members/${ownerId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'MEMBER' })
    expect(res.status).toBe(400)
  })

  it('MEMBER cannot change roles', async () => {
    const res = await api
      .patch(`/api/projects/${projectId}/members/${viewerId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ role: 'OWNER' })
    expect(res.status).toBe(403)
  })
})

describe('DELETE /api/projects/:id/members/:userId', () => {
  it('OWNER can remove a member', async () => {
    const res = await api
      .delete(`/api/projects/${projectId}/members/${memberId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(res.status).toBe(200)
    const member = await testPrisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: memberId } },
    })
    expect(member).toBeNull()
  })

  it('member can leave project (self-removal)', async () => {
    const res = await api
      .delete(`/api/projects/${projectId}/members/${memberId}`)
      .set('Authorization', `Bearer ${memberToken}`)
    expect(res.status).toBe(200)
  })

  it('blocks last OWNER from leaving', async () => {
    const res = await api
      .delete(`/api/projects/${projectId}/members/${ownerId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(res.status).toBe(400)
  })

  it('removing a member does NOT clear their assigned tasks', async () => {
    // Create a project task assigned to the member
    const task = await testPrisma.task.create({
      data: {
        title: 'Assigned task',
        userId: ownerId,
        projectId,
        assigneeId: memberId,
      },
    })
    // Remove the member
    await api
      .delete(`/api/projects/${projectId}/members/${memberId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
    // Task should still retain assigneeId
    const refreshed = await testPrisma.task.findUnique({ where: { id: task.id } })
    expect(refreshed!.assigneeId).toBe(memberId)
  })
})

describe('GET /api/projects/:id/tasks', () => {
  it('returns tasks scoped to the project', async () => {
    await testPrisma.task.create({ data: { title: 'Project task', userId: ownerId, projectId } })
    const res = await api.get(`/api/projects/${projectId}/tasks`).set('Authorization', `Bearer ${ownerToken}`)
    expect(res.status).toBe(200)
    expect(res.body.data.tasks.length).toBeGreaterThan(0)
  })

  it('does NOT return personal tasks (projectId IS NULL) in project task list', async () => {
    // Create a personal task for the owner (no projectId)
    const personal = await testPrisma.task.create({
      data: { title: 'Personal task', userId: ownerId },
    })
    const res = await api.get(`/api/projects/${projectId}/tasks`).set('Authorization', `Bearer ${ownerToken}`)
    expect(res.body.data.tasks.some((t: any) => t.id === personal.id)).toBe(false)
  })
})

describe('POST /api/projects/:id/tasks', () => {
  it('MEMBER can create a task', async () => {
    const res = await api
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'New task' })
    expect(res.status).toBe(201)
    expect(res.body.data.task.userId).toBe(memberId)   // creator = userId
    expect(res.body.data.task.assigneeId).toBeNull()    // no assignee
  })

  it('sets userId to creator (not assignee)', async () => {
    const res = await api
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Assigned task', assigneeId: memberId })
    expect(res.status).toBe(201)
    expect(res.body.data.task.userId).toBe(ownerId)    // creator
    expect(res.body.data.task.assigneeId).toBe(memberId) // assignee
  })

  it('returns 400 when assigneeId is not a project member', async () => {
    await createTestUser({ name: 'Outsider', email: 'out2@test.com' })
    const { userId: outId } = await getAuthToken('out2@test.com', 'password123')
    const res = await api
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Bad task', assigneeId: outId })
    expect(res.status).toBe(400)
  })

  it('VIEWER cannot create task', async () => {
    const res = await api
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ title: 'Viewer task' })
    expect(res.status).toBe(403)
  })
})

describe('POST /api/project-invites/accept/:token', () => {
  it('accepts a valid invite and creates ProjectMember', async () => {
    await createTestUser({ name: 'Invitee', email: 'invitee@test.com' })
    const inv = await getAuthToken('invitee@test.com', 'password123')
    await testPrisma.projectInvite.create({
      data: {
        projectId,
        invitedBy: ownerId,
        email: 'invitee@test.com',
        role: 'MEMBER',
        token: 'validtoken',
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      },
    })
    const res = await api
      .post('/api/project-invites/accept/validtoken')
      .set('Authorization', `Bearer ${inv.accessToken}`)
    expect(res.status).toBe(200)
    const member = await testPrisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: inv.userId } },
    })
    expect(member).not.toBeNull()
    expect(member!.role).toBe('MEMBER')
  })

  it('returns 410 for expired token', async () => {
    await createTestUser({ name: 'Invitee2', email: 'inv2@test.com' })
    const inv = await getAuthToken('inv2@test.com', 'password123')
    await testPrisma.projectInvite.create({
      data: {
        projectId,
        invitedBy: ownerId,
        email: 'inv2@test.com',
        role: 'MEMBER',
        token: 'expiredtoken',
        expiresAt: new Date(Date.now() - 1000),
      },
    })
    const res = await api
      .post('/api/project-invites/accept/expiredtoken')
      .set('Authorization', `Bearer ${inv.accessToken}`)
    expect(res.status).toBe(410)
  })

  it('returns 409 for already-accepted token', async () => {
    await createTestUser({ name: 'Invitee3', email: 'inv3@test.com' })
    const inv = await getAuthToken('inv3@test.com', 'password123')
    await testPrisma.projectInvite.create({
      data: {
        projectId,
        invitedBy: ownerId,
        email: 'inv3@test.com',
        role: 'MEMBER',
        token: 'usedtoken',
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        accepted: true,
      },
    })
    const res = await api
      .post('/api/project-invites/accept/usedtoken')
      .set('Authorization', `Bearer ${inv.accessToken}`)
    expect(res.status).toBe(409)
  })

  it('returns 403 for email mismatch', async () => {
    await createTestUser({ name: 'Wrong', email: 'wrong@test.com' })
    const wrong = await getAuthToken('wrong@test.com', 'password123')
    await testPrisma.projectInvite.create({
      data: {
        projectId,
        invitedBy: ownerId,
        email: 'someone-else@test.com',
        role: 'MEMBER',
        token: 'mismatchtoken',
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      },
    })
    const res = await api
      .post('/api/project-invites/accept/mismatchtoken')
      .set('Authorization', `Bearer ${wrong.accessToken}`)
    expect(res.status).toBe(403)
  })
})

describe('GET /api/tasks (personal list)', () => {
  it('includes project tasks assigned to caller', async () => {
    const task = await testPrisma.task.create({
      data: { title: 'Assigned project task', userId: ownerId, projectId, assigneeId: memberId },
    })
    const res = await api.get('/api/tasks').set('Authorization', `Bearer ${memberToken}`)
    expect(res.body.data.tasks.some((t: any) => t.id === task.id)).toBe(true)
  })

  it('does NOT include project tasks not assigned to caller', async () => {
    const task = await testPrisma.task.create({
      data: { title: 'Unassigned project task', userId: ownerId, projectId },
    })
    const res = await api.get('/api/tasks').set('Authorization', `Bearer ${memberToken}`)
    expect(res.body.data.tasks.some((t: any) => t.id === task.id)).toBe(false)
  })
})

describe('PATCH /api/tasks/:id (project task role check)', () => {
  let taskId: string

  beforeEach(async () => {
    const task = await testPrisma.task.create({
      data: { title: 'Project task', userId: ownerId, projectId },
    })
    taskId = task.id
  })

  it('VIEWER cannot edit a project task', async () => {
    const res = await api
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ title: 'Hacked' })
    expect(res.status).toBe(403)
  })

  it('MEMBER can edit a project task', async () => {
    const res = await api
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'Updated' })
    expect(res.status).toBe(200)
  })

  it('returns 400 when updating assigneeId to non-member', async () => {
    await createTestUser({ name: 'Out3', email: 'out3@test.com' })
    const { userId: outId } = await getAuthToken('out3@test.com', 'password123')
    const res = await api
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ assigneeId: outId })
    expect(res.status).toBe(400)
  })
})
```

- [ ] **Step 2: Run tests (expect failure — TDD red step)**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --testPathPattern="projects.test" 2>&1 | head -40
```

Expected: Tests fail. Acceptable failures: route 404s, "Cannot find module", or TypeScript errors from missing service/router. If tests accidentally pass, stop and investigate — the implementation may already exist from a prior run.

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/projects/projects.test.ts
git commit -m "test(projects): write failing integration tests (TDD red step)"
```

---

## Task 4: Projects schema (Zod)

**Files:**
- Create: `backend/src/modules/projects/projects.schema.ts`

- [ ] **Step 1: Create Zod schemas**

Create `backend/src/modules/projects/projects.schema.ts`:

```typescript
import { z } from 'zod'

export const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
})

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
})

export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['MEMBER', 'VIEWER']).default('MEMBER'),
})

export const changeMemberRoleSchema = z.object({
  role: z.enum(['OWNER', 'MEMBER', 'VIEWER']),
})

export const createProjectTaskSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  scheduledAt: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  categoryId: z.string().optional(),
  assigneeId: z.string().optional(),
})

export const projectsQuerySchema = z.object({
  status: z.enum(['active', 'archived']).optional(),
})
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/projects/projects.schema.ts
git commit -m "feat(projects): add Zod validation schemas"
```

---

## Task 5: Projects service

**Files:**
- Create: `backend/src/modules/projects/projects.service.ts`

- [ ] **Step 1: Create the service**

Create `backend/src/modules/projects/projects.service.ts`:

```typescript
import crypto from 'crypto'
import { ProjectRole } from '@prisma/client'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { sendProjectInviteEmail } from '../../services/email.service'

const INVITE_TTL_MS = 72 * 60 * 60 * 1000

function generateToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

const PROJECT_SELECT = {
  id: true,
  name: true,
  description: true,
  status: true,
  createdById: true,
  createdBy: { select: { id: true, name: true } },
  createdAt: true,
  updatedAt: true,
  members: {
    select: {
      id: true,
      role: true,
      joinedAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
}

// ── Project CRUD ──────────────────────────────────────────────────────────────

export async function createProject(userId: string, data: { name: string; description?: string }) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: { name: data.name, description: data.description, createdById: userId },
      select: PROJECT_SELECT,
    })
    await tx.projectMember.create({
      data: { projectId: project.id, userId, role: 'OWNER' },
    })
    return project
  })
}

export async function listProjects(userId: string, status?: string) {
  const memberships = await prisma.projectMember.findMany({
    where: { userId },
    select: {
      role: true,
      project: {
        select: {
          ...PROJECT_SELECT,
          invites: {
            where: { accepted: false, expiresAt: { gt: new Date() } },
            select: { id: true, email: true, role: true, expiresAt: true },
          },
        },
      },
    },
  })
  return memberships
    .filter((m) => {
      const s = m.project.status
      return status === 'archived' ? s === 'ARCHIVED' : s === 'ACTIVE'
    })
    .map((m) => ({ ...m.project, myRole: m.role }))
}

export async function getProject(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      ...PROJECT_SELECT,
      invites: {
        where: { accepted: false, expiresAt: { gt: new Date() } },
        select: { id: true, email: true, role: true, expiresAt: true },
      },
    },
  })
  if (!project) throw new AppError('Project not found', 404)
  return project
}

export async function updateProject(
  projectId: string,
  data: { name?: string; description?: string | null; status?: 'ACTIVE' | 'ARCHIVED' }
) {
  return prisma.project.update({
    where: { id: projectId },
    data,
    select: PROJECT_SELECT,
  })
}

export async function deleteProject(projectId: string) {
  await prisma.project.delete({ where: { id: projectId } })
}

// ── Member management ─────────────────────────────────────────────────────────

export async function inviteMember(
  projectId: string,
  invitedBy: string,
  email: string,
  role: ProjectRole
): Promise<void> {
  const inviter = await prisma.user.findUnique({
    where: { id: invitedBy },
    select: { name: true },
  })
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true },
  })
  if (!inviter || !project) throw new AppError('Project or inviter not found', 404)

  // 409 if already a member
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: existing.id } },
    })
    if (member) throw new AppError('User is already a project member', 409)
  }

  const expiresAt = new Date(Date.now() + INVITE_TTL_MS)
  const token = generateToken()

  // Resend if PENDING (non-expired) invite exists for same project + email.
  // Expired invites are treated as stale — a new row is created instead.
  const pendingInvite = await prisma.projectInvite.findFirst({
    where: { projectId, email, accepted: false, expiresAt: { gt: new Date() } },
  })

  if (pendingInvite) {
    await prisma.projectInvite.update({
      where: { id: pendingInvite.id },
      data: { token, expiresAt, role },
    })
  } else {
    await prisma.projectInvite.create({
      data: { projectId, invitedBy, email, role, token, expiresAt },
    })
  }

  await sendProjectInviteEmail(email, inviter.name, project.name, role, token)
}

export async function acceptInvite(userId: string, token: string): Promise<string> {
  const invite = await prisma.projectInvite.findUnique({ where: { token } })
  if (!invite) throw new AppError('Invite not found', 404)
  if (invite.accepted) throw new AppError('This invite has already been used', 409)
  if (invite.expiresAt < new Date()) throw new AppError('This invite has expired', 410)

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } })
  if (!user) throw new AppError('User not found', 404)
  if (user.email !== invite.email) throw new AppError('This invite was sent to a different email address', 403)

  await prisma.$transaction([
    prisma.projectInvite.update({ where: { token }, data: { accepted: true } }),
    prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: invite.projectId, userId } },
      create: { projectId: invite.projectId, userId, role: invite.role },
      update: { role: invite.role },
    }),
  ])

  return invite.projectId
}

export async function changeMemberRole(
  projectId: string,
  targetUserId: string,
  newRole: ProjectRole
): Promise<void> {
  if (newRole !== 'OWNER') {
    // Guard: cannot demote last OWNER
    const owners = await prisma.projectMember.count({
      where: { projectId, role: 'OWNER' },
    })
    const target = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: targetUserId } },
    })
    if (!target) throw new AppError('Member not found', 404)
    if (target.role === 'OWNER' && owners <= 1) {
      throw new AppError('Cannot demote the last OWNER. Transfer ownership first.', 400)
    }
  }
  await prisma.projectMember.update({
    where: { projectId_userId: { projectId, userId: targetUserId } },
    data: { role: newRole },
  })
}

export async function removeMember(projectId: string, targetUserId: string): Promise<void> {
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: targetUserId } },
  })
  if (!member) throw new AppError('Member not found', 404)

  if (member.role === 'OWNER') {
    const ownerCount = await prisma.projectMember.count({
      where: { projectId, role: 'OWNER' },
    })
    if (ownerCount <= 1) {
      throw new AppError('Cannot remove the last OWNER. Transfer ownership first.', 400)
    }
  }

  await prisma.projectMember.delete({
    where: { projectId_userId: { projectId, userId: targetUserId } },
  })
}

// ── Project tasks ─────────────────────────────────────────────────────────────

const PROJECT_TASK_SELECT = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  scheduledAt: true,
  dueDate: true,
  completedAt: true,
  userId: true,
  projectId: true,
  assigneeId: true,
  assignee: { select: { id: true, name: true } },
  category: { select: { id: true, name: true, color: true } },
  createdAt: true,
  updatedAt: true,
}

export async function listProjectTasks(projectId: string) {
  return prisma.task.findMany({
    where: { projectId },
    select: PROJECT_TASK_SELECT,
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
  })
}

export async function createProjectTask(
  projectId: string,
  creatorId: string,
  data: {
    title: string
    description?: string
    priority?: string
    scheduledAt?: string
    dueDate?: string
    categoryId?: string
    assigneeId?: string
  }
) {
  // Validate assigneeId is a project member
  if (data.assigneeId) {
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: data.assigneeId } },
    })
    if (!member) throw new AppError('Assignee is not a project member', 400)
  }

  return prisma.task.create({
    data: {
      title: data.title,
      description: data.description,
      priority: (data.priority as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT') ?? 'MEDIUM',
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined,
      dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      userId: creatorId,
      projectId,
      assigneeId: data.assigneeId,
      categoryId: data.categoryId,
    },
    select: PROJECT_TASK_SELECT,
  })
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/projects/projects.service.ts
git commit -m "feat(projects): add projects service (CRUD, members, invites, tasks)"
```

---

## Task 6: Projects controller + router + project-invites router

**Files:**
- Create: `backend/src/modules/projects/projects.controller.ts`
- Create: `backend/src/modules/projects/projects.router.ts`
- Create: `backend/src/modules/projects/project-invites.router.ts`

- [ ] **Step 1: Create the controller**

Create `backend/src/modules/projects/projects.controller.ts`:

```typescript
import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { AppError } from '../../utils/errors'
import { successResponse } from '../../utils/apiResponse'
import { prisma } from '../../config/database'
import * as projectsService from './projects.service'

// ── Project CRUD ──────────────────────────────────────────────────────────────

export async function createProjectHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const project = await projectsService.createProject(req.user.id, req.body)
  res.status(201).json(successResponse(project, 'Project created'))
}

export async function listProjectsHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = req.query.status as string | undefined
  const projects = await projectsService.listProjects(req.user.id, status)
  res.json(successResponse(projects))
}

export async function getProjectHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const project = await projectsService.getProject(req.params.id)
  res.json(successResponse({ ...project, myRole: (req as any).projectRole }))
}

export async function updateProjectHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  if ((req as any).projectRole !== 'OWNER') throw new AppError('Owner role required', 403)
  const project = await projectsService.updateProject(req.params.id, req.body)
  res.json(successResponse(project))
}

export async function deleteProjectHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  if ((req as any).projectRole !== 'OWNER') throw new AppError('Owner role required', 403)
  await projectsService.deleteProject(req.params.id)
  res.json(successResponse(null, 'Project deleted'))
}

// ── Members ───────────────────────────────────────────────────────────────────

export async function inviteMemberHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  if ((req as any).projectRole !== 'OWNER') throw new AppError('Owner role required', 403)
  const { email, role } = req.body as { email: string; role: 'MEMBER' | 'VIEWER' }
  await projectsService.inviteMember(req.params.id, req.user.id, email, role)
  res.status(201).json(successResponse(null, 'Invite sent'))
}

export async function changeMemberRoleHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  if ((req as any).projectRole !== 'OWNER') throw new AppError('Owner role required', 403)
  await projectsService.changeMemberRole(req.params.id, req.params.userId, req.body.role)
  res.json(successResponse(null, 'Role updated'))
}

export async function removeMemberHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  await projectsService.removeMember(req.params.id, req.params.userId)
  res.json(successResponse(null, 'Member removed'))
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

export async function listProjectTasksHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const tasks = await projectsService.listProjectTasks(req.params.id)
  res.json(successResponse({ tasks }))
}

export async function createProjectTaskHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const role = (req as any).projectRole as string
  if (role === 'VIEWER') throw new AppError('VIEWERs cannot create tasks', 403)
  const task = await projectsService.createProjectTask(req.params.id, req.user.id, req.body)
  res.status(201).json(successResponse({ task }, 'Task created'))
}

// ── Invite acceptance (used by project-invites router) ────────────────────────

export async function getProjectInviteInfoHandler(req: Request, res: Response): Promise<void> {
  // Unauthenticated — used by the accept page to show project name and inviter name
  const invite = await prisma.projectInvite.findUnique({
    where: { token: req.params.token },
    select: {
      email: true,
      role: true,
      expiresAt: true,
      accepted: true,
      project: { select: { id: true, name: true } },
      inviter: { select: { name: true } },
    },
  })
  if (!invite) throw new AppError('Invite not found', 404)
  res.json(successResponse({
    projectName: invite.project.name,
    inviterName: invite.inviter.name,
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expiresAt,
    accepted: invite.accepted,
  }))
}

export async function acceptProjectInviteHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const projectId = await projectsService.acceptInvite(req.user.id, req.params.token)
  res.json(successResponse({ projectId }, 'Invite accepted'))
}
```

- [ ] **Step 2: Create the projects router with role middleware**

Create `backend/src/modules/projects/projects.router.ts`:

```typescript
import { Router, Request, Response, NextFunction } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware, AuthenticatedRequest } from '../../middleware/auth.middleware'
import { validate } from '../../middleware/validate.middleware'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import {
  createProjectSchema,
  updateProjectSchema,
  inviteMemberSchema,
  changeMemberRoleSchema,
  createProjectTaskSchema,
  projectsQuerySchema,
} from './projects.schema'
import {
  createProjectHandler,
  listProjectsHandler,
  getProjectHandler,
  updateProjectHandler,
  deleteProjectHandler,
  inviteMemberHandler,
  changeMemberRoleHandler,
  removeMemberHandler,
  listProjectTasksHandler,
  createProjectTaskHandler,
} from './projects.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))

// Routes that do NOT need the :id role middleware
router.post('/', validate(createProjectSchema), asyncHandler(createProjectHandler))
router.get('/', validate(projectsQuerySchema, 'query'), asyncHandler(listProjectsHandler))

// Role enforcement middleware — applied to all /:id/* routes
async function projectRoleMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const { id: projectId } = req.params
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: req.user.id } },
  })
  if (!membership) throw new AppError('Not a project member', 403)
  ;(req as any).projectRole = membership.role
  next()
}

const projectRouter = Router({ mergeParams: true })
projectRouter.use(asyncHandler(projectRoleMiddleware))

projectRouter.get('/', asyncHandler(getProjectHandler))
projectRouter.patch('/', validate(updateProjectSchema), asyncHandler(updateProjectHandler))
projectRouter.delete('/', asyncHandler(deleteProjectHandler))

projectRouter.post('/members/invite', validate(inviteMemberSchema), asyncHandler(inviteMemberHandler))
projectRouter.patch('/members/:userId', validate(changeMemberRoleSchema), asyncHandler(changeMemberRoleHandler))
projectRouter.delete('/members/:userId', asyncHandler(removeMemberHandler))

projectRouter.get('/tasks', asyncHandler(listProjectTasksHandler))
projectRouter.post('/tasks', validate(createProjectTaskSchema), asyncHandler(createProjectTaskHandler))

router.use('/:id', projectRouter)

export { router as projectsRouter }
```

- [ ] **Step 3: Create the project-invites router**

Create `backend/src/modules/projects/project-invites.router.ts`:

```typescript
import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { acceptProjectInviteHandler, getProjectInviteInfoHandler } from './projects.controller'

// Registered at /api/project-invites — separate from /api/projects/:id/* to avoid
// the /:id middleware capturing "accept" as a project ID.
const router = Router()

// GET /:token — unauthenticated; shows project name and inviter on the accept page
router.get('/:token', asyncHandler(getProjectInviteInfoHandler))

router.use(asyncHandler(authMiddleware))
router.post('/accept/:token', asyncHandler(acceptProjectInviteHandler))

export { router as projectInvitesRouter }
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/projects/
git commit -m "feat(projects): add projects controller, router, and project-invites router"
```

---

## Task 7: Update tasks module

**Files:**
- Modify: `backend/src/modules/tasks/tasks.service.ts`
- Modify: `backend/src/modules/tasks/tasks.schema.ts`

- [ ] **Step 1: Read the current getTasks and update functions**

Read `backend/src/modules/tasks/tasks.service.ts` lines 1–100 to understand the exact `where` clause and `TASK_SELECT` constant before editing.

- [ ] **Step 2: Update getTasks to include assigned project tasks**

Find the `where` clause in `getTasks`. Currently it includes `userId` as a filter. Change it so the base condition becomes:

```typescript
// Old (approximate):
const where: Prisma.TaskWhereInput = { userId }

// New — include assigned project tasks:
const where: Prisma.TaskWhereInput = {
  OR: [
    { userId, projectId: null },     // personal tasks (no project)
    { assigneeId: userId },           // project tasks assigned to me
  ],
}
```

The existing filter overlays (status, priority, search, etc.) must be combined via AND with this OR. The full where becomes:

```typescript
const where: Prisma.TaskWhereInput = {
  AND: [
    {
      OR: [
        { userId, projectId: null },
        { assigneeId: userId },
      ],
    },
    ...(filters from existing code)
  ],
}
```

Also update `TASK_SELECT` to include `projectId`, `assigneeId`, and `project { id name }` so the frontend can show the project pill:

```typescript
const TASK_SELECT = {
  // ... all existing fields ...
  projectId: true,
  assigneeId: true,
  project: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true } },
}
```

- [ ] **Step 3: Add project role check to updateTask and deleteTask**

In the `updateTask` function, after fetching the task and verifying ownership, add:

```typescript
// If task belongs to a project, verify caller has MEMBER or OWNER role
if (task.projectId) {
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: task.projectId, userId } },
  })
  if (!membership) throw new AppError('Not a project member', 403)
  if (membership.role === 'VIEWER') throw new AppError('VIEWERs cannot edit tasks', 403)
}
```

For `assigneeId` updates — validate new assignee is a project member:

```typescript
if (data.assigneeId !== undefined && task.projectId) {
  if (data.assigneeId !== null) {
    const assigneeMember = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: task.projectId, userId: data.assigneeId } },
    })
    if (!assigneeMember) throw new AppError('Assignee is not a project member', 400)
  }
}
```

Apply the same role check to `deleteTask`.

- [ ] **Step 4: Add assigneeId to updateTaskSchema**

In `backend/src/modules/tasks/tasks.schema.ts`, find `updateTaskSchema` and add:

```typescript
assigneeId: z.string().nullable().optional(),
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/tasks/tasks.service.ts backend/src/modules/tasks/tasks.schema.ts
git commit -m "feat(projects): extend getTasks OR clause for assigned tasks; add project role check to update/delete"
```

---

## Task 8: Wire up in app.ts

**Files:**
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Register project-invites router BEFORE projects router**

In `backend/src/app.ts`, add imports alongside other router imports:

```typescript
import { projectInvitesRouter } from './modules/projects/project-invites.router'
import { projectsRouter } from './modules/projects/projects.router'
```

Register routes — **project-invites MUST come before projects** to prevent `/:id` middleware from capturing "project-invites" as a project ID:

```typescript
app.use('/api/project-invites', projectInvitesRouter)  // FIRST
app.use('/api/projects', projectsRouter)
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add backend/src/app.ts
git commit -m "feat(projects): register project-invites and projects routers in app.ts"
```

---

## Task 9: Run tests — verify green (TDD green step)

All implementation is now in place (Tasks 4–7). This task runs the test suite written in Task 3 to confirm everything passes.

**Files:** (none — tests were written in Task 3)

- [ ] **Step 1: Run projects tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --testPathPattern="projects" --watchAll=false
```

Expected: All tests PASS.

- [ ] **Step 2: Run full backend test suite**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test
```

Expected: All tests PASS with zero regressions.

- [ ] **Step 3: Commit test run confirmation (only if no prior commit covers it)**

> No new files to add — tests were committed in Task 3.

---


---

## Task 10: Frontend types + service + hooks

**Files:**
- Modify: `frontend/src/types/task.types.ts`
- Create: `frontend/src/types/project.types.ts`
- Create: `frontend/src/services/projects.service.ts`
- Create: `frontend/src/hooks/useProjects.ts`

- [ ] **Step 1: Extend Task type with project fields**

In `frontend/src/types/task.types.ts`, add to the `Task` interface:

```typescript
projectId?: string | null
assigneeId?: string | null
project?: { id: string; name: string } | null
assignee?: { id: string; name: string } | null
```

- [ ] **Step 2: Create project types**

Create `frontend/src/types/project.types.ts`:

```typescript
export type ProjectRole = 'OWNER' | 'MEMBER' | 'VIEWER'
export type ProjectStatus = 'ACTIVE' | 'ARCHIVED'

export interface ProjectMember {
  id: string
  role: ProjectRole
  joinedAt: string
  user: { id: string; name: string; email: string }
}

export interface ProjectInvite {
  id: string
  email: string
  role: ProjectRole
  expiresAt: string
}

export interface Project {
  id: string
  name: string
  description?: string | null
  status: ProjectStatus
  createdById: string
  createdBy: { id: string; name: string }
  members: ProjectMember[]
  invites?: ProjectInvite[]
  myRole?: ProjectRole
  createdAt: string
  updatedAt: string
}

export interface CreateProjectInput {
  name: string
  description?: string
}

export interface CreateProjectTaskInput {
  title: string
  description?: string
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  scheduledAt?: string
  dueDate?: string
  categoryId?: string
  assigneeId?: string
}
```

- [ ] **Step 3: Create projects service**

Create `frontend/src/services/projects.service.ts`:

```typescript
import { api } from '@/lib/api'
import type { Project, CreateProjectInput, CreateProjectTaskInput } from '@/types/project.types'
import type { Task } from '@/types/task.types'

interface ApiResponse<T> { data: T }

export const projectsService = {
  listProjects: async (status?: string): Promise<Project[]> => {
    const { data } = await api.get<ApiResponse<Project[]>>('/api/projects', {
      params: status ? { status } : undefined,
    })
    return data.data
  },

  getProject: async (id: string): Promise<Project> => {
    const { data } = await api.get<ApiResponse<Project>>(`/api/projects/${id}`)
    return data.data
  },

  createProject: async (input: CreateProjectInput): Promise<Project> => {
    const { data } = await api.post<ApiResponse<Project>>('/api/projects', input)
    return data.data
  },

  updateProject: async (id: string, input: Partial<CreateProjectInput & { status: string }>): Promise<Project> => {
    const { data } = await api.patch<ApiResponse<Project>>(`/api/projects/${id}`, input)
    return data.data
  },

  deleteProject: async (id: string): Promise<void> => {
    await api.delete(`/api/projects/${id}`)
  },

  inviteMember: async (projectId: string, email: string, role: string): Promise<void> => {
    await api.post(`/api/projects/${projectId}/members/invite`, { email, role })
  },

  changeMemberRole: async (projectId: string, userId: string, role: string): Promise<void> => {
    await api.patch(`/api/projects/${projectId}/members/${userId}`, { role })
  },

  removeMember: async (projectId: string, userId: string): Promise<void> => {
    await api.delete(`/api/projects/${projectId}/members/${userId}`)
  },

  listProjectTasks: async (projectId: string): Promise<Task[]> => {
    const { data } = await api.get<ApiResponse<{ tasks: Task[] }>>(`/api/projects/${projectId}/tasks`)
    return data.data.tasks
  },

  createProjectTask: async (projectId: string, input: CreateProjectTaskInput): Promise<Task> => {
    const { data } = await api.post<ApiResponse<{ task: Task }>>(`/api/projects/${projectId}/tasks`, input)
    return data.data.task
  },

  acceptInvite: async (token: string): Promise<{ projectId: string }> => {
    const { data } = await api.post<ApiResponse<{ projectId: string }>>(`/api/project-invites/accept/${token}`)
    return data.data
  },
}
```

- [ ] **Step 4: Create hooks**

Create `frontend/src/hooks/useProjects.ts`:

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { projectsService } from '@/services/projects.service'
import type { CreateProjectInput, CreateProjectTaskInput } from '@/types/project.types'

export function useProjects(status?: string) {
  return useQuery({
    queryKey: ['projects', status],
    queryFn: () => projectsService.listProjects(status),
    staleTime: 30000,
  })
}

export function useProject(id: string) {
  return useQuery({
    queryKey: ['projects', id],
    queryFn: () => projectsService.getProject(id),
    enabled: !!id,
    staleTime: 30000,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateProjectInput) => projectsService.createProject(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project created')
    },
    onError: () => toast.error('Failed to create project'),
  })
}

export function useUpdateProject(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Parameters<typeof projectsService.updateProject>[1]) =>
      projectsService.updateProject(projectId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects', projectId] }),
    onError: () => toast.error('Failed to update project'),
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => projectsService.deleteProject(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project deleted')
    },
  })
}

export function useInviteMember(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ email, role }: { email: string; role: string }) =>
      projectsService.inviteMember(projectId, email, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      toast.success('Invite sent')
    },
    onError: () => toast.error('Failed to send invite'),
  })
}

export function useChangeMemberRole(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      projectsService.changeMemberRole(projectId, userId, role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects', projectId] }),
  })
}

export function useRemoveMember(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => projectsService.removeMember(projectId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      toast.success('Member removed')
    },
  })
}

export function useProjectTasks(projectId: string) {
  return useQuery({
    queryKey: ['project-tasks', projectId],
    queryFn: () => projectsService.listProjectTasks(projectId),
    enabled: !!projectId,
    staleTime: 30000,
  })
}

export function useCreateProjectTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateProjectTaskInput) =>
      projectsService.createProjectTask(projectId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-tasks', projectId] })
      toast.success('Task created')
    },
    onError: () => toast.error('Failed to create task'),
  })
}

export function useAcceptProjectInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (token: string) => projectsService.acceptInvite(token),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] }),
  })
}
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/types/task.types.ts frontend/src/types/project.types.ts frontend/src/services/projects.service.ts frontend/src/hooks/useProjects.ts
git commit -m "feat(projects): add project types, service, and React Query hooks"
```

---

## Task 11: TaskCard project pill

**Files:**
- Modify: `frontend/src/components/tasks/TaskCard.tsx`

- [ ] **Step 1: Read current TaskCard**

Read `frontend/src/components/tasks/TaskCard.tsx` to understand its current structure before editing.

- [ ] **Step 2: Add project pill tag**

Inside the TaskCard component, after the task title (or in the metadata row alongside priority/category), add a project name pill if `task.project` is set:

```tsx
import { useRouter } from 'next/navigation'

// In the component body:
const router = useRouter()

// In the JSX (add next to existing metadata like priority badge):
{task.project && (
  <button
    onClick={(e) => {
      e.stopPropagation()
      router.push(`/projects/${task.project!.id}`)
    }}
    className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs text-indigo-400 hover:bg-indigo-500/25 transition-colors"
  >
    <span className="truncate max-w-[80px]">{task.project.name}</span>
  </button>
)}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/tasks/TaskCard.tsx
git commit -m "feat(projects): add project name pill tag to TaskCard"
```

---

## Task 12: Projects list page

**Files:**
- Create: `frontend/src/app/(app)/projects/page.tsx`

- [ ] **Step 1: Create the page**

Create `frontend/src/app/(app)/projects/page.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useProjects, useCreateProject } from '@/hooks/useProjects'
import { FolderOpen, Plus, Users } from 'lucide-react'
import type { Project } from '@/types/project.types'

const ROLE_COLORS: Record<string, string> = {
  OWNER: 'bg-indigo-500/20 text-indigo-300',
  MEMBER: 'bg-emerald-500/20 text-emerald-300',
  VIEWER: 'bg-zinc-500/20 text-zinc-400',
}

export default function ProjectsPage() {
  const router = useRouter()
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [open, setOpen] = useState(false)

  const { data: projects = [], isLoading } = useProjects()
  const createProject = useCreateProject()

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    createProject.mutate(
      { name: newName.trim(), description: newDesc.trim() || undefined },
      {
        onSuccess: (p) => {
          setOpen(false)
          setNewName('')
          setNewDesc('')
          router.push(`/projects/${p.id}`)
        },
      }
    )
  }

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading…</div>
  }

  return (
    <div className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Projects</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" /> New Project
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New project</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-2">
              <Input
                placeholder="Project name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
              <Input
                placeholder="Description (optional)"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
              <Button type="submit" className="w-full" disabled={createProject.isPending}>
                {createProject.isPending ? 'Creating…' : 'Create project'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <FolderOpen className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground">No projects yet.</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Create one or wait for an invite.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project: Project & { myRole?: string }) => (
            <Card
              key={project.id}
              className="cursor-pointer hover:border-indigo-500/50 transition-colors"
              onClick={() => router.push(`/projects/${project.id}`)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-sm leading-snug">{project.name}</p>
                  {project.myRole && (
                    <Badge className={`text-xs flex-shrink-0 ${ROLE_COLORS[project.myRole] ?? ''}`}>
                      {project.myRole.charAt(0) + project.myRole.slice(1).toLowerCase()}
                    </Badge>
                  )}
                </div>
                {project.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{project.description}</p>
                )}
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="h-3.5 w-3.5" />
                  {project.members.length} member{project.members.length !== 1 ? 's' : ''}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add "frontend/src/app/(app)/projects/page.tsx"
git commit -m "feat(projects): add projects list page"
```

---

## Task 13: Project detail page

**Files:**
- Create: `frontend/src/app/(app)/projects/[id]/page.tsx`

- [ ] **Step 1: Create the project detail page**

Create `frontend/src/app/(app)/projects/[id]/page.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { useProject, useProjectTasks, useCreateProjectTask, useInviteMember, useChangeMemberRole, useRemoveMember, useDeleteProject } from '@/hooks/useProjects'
import { TaskList } from '@/components/tasks/TaskList'
import { TaskForm } from '@/components/tasks/TaskForm'
import { ArrowLeft, UserMinus, Settings } from 'lucide-react'
import type { ProjectRole } from '@/types/project.types'
import { useAuthStore } from '@/store/authStore'

const ROLE_LABELS: Record<ProjectRole, string> = {
  OWNER: 'Owner',
  MEMBER: 'Member',
  VIEWER: 'Viewer',
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const currentUserId = useAuthStore((s) => s.user?.id)

  const { data: project, isLoading } = useProject(id)
  const { data: tasks = [], isLoading: tasksLoading } = useProjectTasks(id)
  const inviteMember = useInviteMember(id)
  const changeRole = useChangeMemberRole(id)
  const removeMember = useRemoveMember(id)
  const deleteProject = useDeleteProject()

  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'MEMBER' | 'VIEWER'>('MEMBER')
  const [taskFormOpen, setTaskFormOpen] = useState(false)

  const myRole = project?.myRole

  function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!inviteEmail.trim()) return
    inviteMember.mutate({ email: inviteEmail.trim(), role: inviteRole }, {
      onSuccess: () => setInviteEmail(''),
    })
  }

  function handleDelete() {
    deleteProject.mutate(id, { onSuccess: () => router.push('/projects') })
  }

  if (isLoading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>
  if (!project) return <div className="p-6 text-sm text-destructive">Project not found</div>

  return (
    <div className="p-4 md:p-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => router.push('/projects')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">{project.name}</h1>
          {project.description && (
            <p className="text-sm text-muted-foreground">{project.description}</p>
          )}
        </div>
        {myRole === 'OWNER' && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                <Settings className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete the project and all its tasks.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      <Tabs defaultValue="tasks">
        <TabsList className="mb-4">
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>

        {/* Tasks tab */}
        <TabsContent value="tasks">
          {myRole !== 'VIEWER' && (
            <Button size="sm" className="mb-4 gap-1.5" onClick={() => setTaskFormOpen(true)}>
              + New Task
            </Button>
          )}
          <TaskList tasks={tasks} isLoading={tasksLoading} />
          <TaskForm
            open={taskFormOpen}
            onOpenChange={setTaskFormOpen}
            defaultProjectId={id}
            projectMembers={project.members}
          />
        </TabsContent>

        {/* Members tab */}
        <TabsContent value="members" className="space-y-4">
          {/* Invite form — OWNER only */}
          {myRole === 'OWNER' && (
            <form onSubmit={handleInvite} className="flex gap-2">
              <Input
                type="email"
                placeholder="email@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="flex-1"
              />
              <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as 'MEMBER' | 'VIEWER')}>
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MEMBER">Member</SelectItem>
                  <SelectItem value="VIEWER">Viewer</SelectItem>
                </SelectContent>
              </Select>
              <Button type="submit" disabled={inviteMember.isPending}>Invite</Button>
            </form>
          )}

          {/* Members list */}
          <div className="space-y-2">
            {project.members.map((member) => (
              <div key={member.id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{member.user.name}</p>
                  <p className="text-xs text-muted-foreground">{member.user.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {myRole === 'OWNER' ? (
                    <Select
                      value={member.role}
                      onValueChange={(v) =>
                        changeRole.mutate({ userId: member.user.id, role: v })
                      }
                    >
                      <SelectTrigger className="h-7 w-24 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="OWNER">Owner</SelectItem>
                        <SelectItem value="MEMBER">Member</SelectItem>
                        <SelectItem value="VIEWER">Viewer</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="secondary" className="text-xs">
                      {ROLE_LABELS[member.role]}
                    </Badge>
                  )}
                  {(myRole === 'OWNER' || member.user.id === currentUserId) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => removeMember.mutate(member.user.id)}
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Pending invites */}
          {project.invites && project.invites.length > 0 && (
            <div className="pt-4 border-t border-border">
              <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide">Pending invites</p>
              {project.invites.map((invite) => (
                <div key={invite.id} className="flex items-center justify-between py-1">
                  <div>
                    <p className="text-sm">{invite.email}</p>
                    <p className="text-xs text-muted-foreground">
                      Expires {new Date(invite.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs">Pending</Badge>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
```

**Note:** `TaskForm` may need `defaultProjectId` and `projectMembers` props added — check its current signature in Task 13 and add these props if they don't exist. The project detail page passes them to enable pre-filling `projectId` and showing an assignee dropdown scoped to project members.

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors. If `TaskForm` doesn't accept `defaultProjectId`/`projectMembers`, check its source and add optional props there (the type errors will guide you).

- [ ] **Step 3: Commit**

```bash
git add "frontend/src/app/(app)/projects/[id]/page.tsx"
git commit -m "feat(projects): add project detail page with Tasks and Members tabs"
```

---

## Task 14: Invite acceptance page + register flow

**Files:**
- Create: `frontend/src/app/(auth)/project-invite/accept/[token]/page.tsx`
- Modify: `frontend/src/app/(auth)/register/page.tsx`
- Modify: `frontend/src/components/auth/RegisterForm.tsx`

- [ ] **Step 1: Create invite acceptance page**

Create `frontend/src/app/(auth)/project-invite/accept/[token]/page.tsx`:

```tsx
'use client'

import React, { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAcceptProjectInvite } from '@/hooks/useProjects'
import { useAuthStore } from '@/store/authStore'

export default function AcceptProjectInvitePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const accessToken = useAuthStore((s) => s.accessToken)
  const acceptMutation = useAcceptProjectInvite()
  const [accepted, setAccepted] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!accessToken) {
      router.replace(`/login?redirect=/project-invite/accept/${token}`)
    }
  }, [accessToken, token, router])

  function handleAccept() {
    acceptMutation.mutate(token, {
      onSuccess: ({ projectId }) => {
        setAccepted(true)
        setTimeout(() => router.push(`/projects/${projectId}`), 1500)
      },
      onError: (err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Failed to accept invite'
        setErrorMsg(msg)
      },
    })
  }

  if (!accessToken) return null

  if (accepted) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-sm text-center">
          <CardContent className="pt-8 pb-6">
            <p className="text-lg font-semibold">✓ Joined! Redirecting…</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (errorMsg) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-sm text-center">
          <CardHeader><CardTitle>Invite error</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">{errorMsg}</p>
            <Button variant="outline" onClick={() => router.push('/projects')}>Go to projects</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader><CardTitle>Accept project invite</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            You've been invited to join a project on Planner.
          </p>
          <Button className="w-full" onClick={handleAccept} disabled={acceptMutation.isPending}>
            {acceptMutation.isPending ? 'Accepting…' : 'Accept invite'}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => router.push('/projects')}>
            Decline
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 2: Update register page to pass projectInvite param**

Read `frontend/src/app/(auth)/register/page.tsx`. Update it to pass `projectInviteToken` to `RegisterForm`:

```tsx
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string; projectInvite?: string }>
}) {
  const { invite, projectInvite } = await searchParams
  return <RegisterForm inviteToken={invite} projectInviteToken={projectInvite} />
}
```

- [ ] **Step 3: Update RegisterForm to auto-accept project invite**

In `frontend/src/components/auth/RegisterForm.tsx`, add `projectInviteToken?: string` to props. After successful registration (after `loginStore(...)`), if `projectInviteToken` is set:

```typescript
if (projectInviteToken) {
  try {
    await projectsService.acceptInvite(projectInviteToken)
  } catch {
    // non-fatal — user is registered, invite may have expired
  }
}
router.push('/dashboard')
```

Import `projectsService` from `@/services/projects.service`.

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add "frontend/src/app/(auth)/project-invite/" "frontend/src/app/(auth)/register/page.tsx" frontend/src/components/auth/RegisterForm.tsx
git commit -m "feat(projects): add invite acceptance page and project invite registration flow"
```

---

## Task 15: Sidebar + final wiring

**Files:**
- Modify: `frontend/src/components/layout/Sidebar.tsx`

- [ ] **Step 1: Add Projects nav link**

In `frontend/src/components/layout/Sidebar.tsx`, add to `navItems` between Tasks and Goals:

```typescript
import { FolderOpen } from 'lucide-react'

// In navItems array, between Tasks and Goals:
{ href: '/projects', label: 'Projects', icon: FolderOpen },
```

- [ ] **Step 2: Run all frontend tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test -- --watchAll=false
```

Expected: PASS — no regressions.

- [ ] **Step 3: Final TypeScript check**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors in both.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/layout/Sidebar.tsx
git commit -m "feat(projects): add Projects nav link to Sidebar"
```

---

## Verification

After all tasks complete:

1. **TypeScript:** Both `frontend` and `backend` compile with 0 errors.
2. **Tests:** `cd backend && npm test` — all pass; `cd frontend && npm test` — all pass.
3. **Manual flow:**
   - Create a project → redirects to project detail
   - Invite a member → they receive email → accept → appear in Members tab
   - VIEWER sees no create/edit controls on Tasks tab
   - Create a project task with assignee → task appears in assignee's personal `/tasks` list with project pill
   - Click project pill → navigates to `/projects/:id`
   - Personal tasks (no project) do NOT appear in project views
   - Completing a project task awards PRODUCTIVITY XP to the assignee
   - VIEWER trying to PATCH /api/tasks/:id for a project task → 403
   - Delete project → all project tasks deleted; personal tasks of members unaffected
