# Family/Caregiver Management — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow one user (caregiver) to manage another user's (dependent's) full account via a linked-accounts model with invite-based onboarding and an `X-Acting-As` header middleware that swaps `req.user` for all downstream services.

**Architecture:** New `CaregiverLink` and `CaregiverInvite` Prisma models. An acting-as middleware (applied globally after JWT auth) swaps `req.user` to the dependent when `X-Acting-As: <dependentUserId>` is present and a live `CaregiverLink` exists. All existing service functions work unchanged. Frontend stores `actingAs` in-memory Zustand (no localStorage) and injects the header via the Axios instance.

**Tech Stack:** Prisma, Express, Zod, Resend (email), Zustand, React Query, Next.js App Router, TypeScript

**Spec:** `docs/superpowers/specs/2026-03-20-family-caregiver-design.md`

---

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `backend/prisma/schema.prisma` | Modify | Add `CaregiverLink`, `CaregiverInvite` models + User relations |
| `backend/src/middleware/auth.middleware.ts` | Modify | Extend `AuthenticatedRequest` with `originalUser` field |
| `backend/src/middleware/actingAs.middleware.ts` | Create | Validate `X-Acting-As` header and swap `req.user` |
| `backend/src/services/email.service.ts` | Modify | Add `sendCaregiverInviteEmail` function |
| `backend/src/modules/caregivers/caregivers.schema.ts` | Create | Zod schemas for invite + accept |
| `backend/src/modules/caregivers/caregivers.service.ts` | Create | sendInvite, acceptInvite, getLinks, revokeLink |
| `backend/src/modules/caregivers/caregivers.controller.ts` | Create | HTTP handlers |
| `backend/src/modules/caregivers/caregivers.router.ts` | Create | Route definitions |
| `backend/src/modules/caregivers/caregivers.test.ts` | Create | Integration tests |
| `backend/src/app.ts` | Modify | Register caregivers router + actingAs middleware |
| `backend/tests/helpers/testDb.ts` | Modify | Add `caregiverLink` + `caregiverInvite` to `resetDb` |
| `frontend/src/store/caregiverStore.ts` | Create | In-memory `actingAs` Zustand store |
| `frontend/src/services/caregivers.service.ts` | Create | API calls for invite/accept/links/revoke |
| `frontend/src/hooks/useCaregivers.ts` | Create | React Query hooks |
| `frontend/src/lib/api.ts` | Modify | Inject `X-Acting-As` header; omit for revoke endpoint |
| `frontend/src/components/layout/AccountSwitcher.tsx` | Create | Dropdown to switch between Me and dependents |
| `frontend/src/components/layout/ActingAsBanner.tsx` | Create | Persistent "Managing: [Name]" banner |
| `frontend/src/app/(app)/caregivers/page.tsx` | Create | Caregivers management page |
| `frontend/src/app/(app)/layout.tsx` | Modify | Add AccountSwitcher + ActingAsBanner |
| `frontend/src/components/layout/Sidebar.tsx` | Modify | Add "Family" nav link |
| `frontend/src/app/(auth)/caregivers/accept/[token]/page.tsx` | Create | Invite acceptance page |
| `frontend/src/app/(auth)/register/page.tsx` | Modify | Pass `invite` query param down to RegisterForm |
| `frontend/src/components/auth/RegisterForm.tsx` | Modify | Pre-fill email + auto-accept on registration |

---

## Task 1: Prisma schema + migration

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add enums and models to schema.prisma**

Add after the existing enums (before `model User`):

```prisma
enum CaregiverStatus {
  PENDING
  ACTIVE
  REVOKED
}
```

Add after the `model UserAchievement` block at the end of the file:

```prisma
model CaregiverLink {
  id          String          @id @default(cuid())
  caregiverId String
  caregiver   User            @relation("CaregiverLinks", fields: [caregiverId], references: [id], onDelete: Cascade)
  dependentId String
  dependent   User            @relation("DependentLinks", fields: [dependentId], references: [id], onDelete: Cascade)
  status      CaregiverStatus @default(PENDING)
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt

  @@unique([caregiverId, dependentId])
  @@index([dependentId, status])
  @@index([caregiverId, status])
}

model CaregiverInvite {
  id          String   @id @default(cuid())
  caregiverId String
  caregiver   User     @relation("CaregiverSentInvites", fields: [caregiverId], references: [id], onDelete: Cascade)
  email       String
  token       String   @unique
  expiresAt   DateTime
  accepted    Boolean  @default(false)
  createdAt   DateTime @default(now())

  @@index([caregiverId, email])
}
```

In `model User`, add these relations after `userAchievements UserAchievement[]`:

```prisma
caregiverLinks   CaregiverLink[]  @relation("CaregiverLinks")
dependentLinks   CaregiverLink[]  @relation("DependentLinks")
caregiverInvites CaregiverInvite[] @relation("CaregiverSentInvites")
```

- [ ] **Step 2: Run migration**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx prisma migrate dev --name add_caregiver
```

Expected: Migration file created, Prisma client regenerated.

- [ ] **Step 3: Verify Prisma client has new types**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(caregiver): add CaregiverLink and CaregiverInvite schema"
```

---

## Task 2: Update testDb + auth middleware types

**Files:**
- Modify: `backend/tests/helpers/testDb.ts`
- Modify: `backend/src/middleware/auth.middleware.ts`

- [ ] **Step 1: Write guard test for originalUser (create empty test file)**

Create `backend/src/modules/caregivers/caregivers.test.ts` with just this import block and one guard test. More tests added in Task 8.

```typescript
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
```

- [ ] **Step 2: Run test — it must PASS before proceeding**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --testPathPattern="caregivers" --watchAll=false
```

Expected: PASS (the task list endpoint returns 200).

- [ ] **Step 3: Add caregiverInvite + caregiverLink to resetDb**

In `backend/tests/helpers/testDb.ts`, add before `await testPrisma.user.deleteMany()`:

```typescript
await testPrisma.caregiverInvite.deleteMany()
await testPrisma.caregiverLink.deleteMany()
```

- [ ] **Step 3: Extend AuthenticatedRequest with originalUser**

In `backend/src/middleware/auth.middleware.ts`, update the interface:

```typescript
export interface AuthenticatedRequest extends Request {
  user: {
    id: string
    name: string
    email: string
    timezone: string
  }
  /** Set by actingAs middleware — always the real logged-in user, even when acting as a dependent. */
  originalUser: {
    id: string
    name: string
    email: string
    timezone: string
  }
}
```

At the end of `authMiddleware`, before `next()`, set `originalUser` to the same object:

```typescript
;(req as AuthenticatedRequest).user = user
;(req as AuthenticatedRequest).originalUser = user
next()
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add backend/tests/helpers/testDb.ts backend/src/middleware/auth.middleware.ts
git commit -m "feat(caregiver): extend AuthenticatedRequest with originalUser, update testDb"
```

---

## Task 3: Acting-as middleware

**Files:**
- Create: `backend/src/middleware/actingAs.middleware.ts`

- [ ] **Step 1: Add failing tests for actingAs middleware to caregivers.test.ts**

Append to `backend/src/modules/caregivers/caregivers.test.ts` (the file created in Task 2):

```typescript
describe('actingAs middleware — pre-implementation stubs', () => {
  it.todo('allows caregiver with ACTIVE link to read dependent tasks via X-Acting-As')
  it.todo('returns 403 with X-Acting-As pointing to non-linked user')
  it.todo('returns 403 with X-Acting-As pointing to a REVOKED link')
})
```

These stubs document the expected behavior before implementation. They will be fleshed out in Task 8.

- [ ] **Step 2: Create the middleware**

Create `backend/src/middleware/actingAs.middleware.ts`:

```typescript
import { Response, NextFunction } from 'express'
import { prisma } from '../config/database'
import { AppError } from '../utils/errors'
import { AuthenticatedRequest } from './auth.middleware'

/**
 * Applied globally after authMiddleware.
 * When X-Acting-As: <dependentUserId> header is present, validates that the
 * caller has an ACTIVE CaregiverLink for that dependent, then swaps req.user
 * to the dependent's user object. req.originalUser is always the real caller.
 */
export async function actingAsMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const targetUserId = req.headers['x-acting-as'] as string | undefined

  if (!targetUserId) {
    return next()
  }

  const caregiverId = req.originalUser.id

  const link = await prisma.caregiverLink.findFirst({
    where: { caregiverId, dependentId: targetUserId, status: 'ACTIVE' },
  })

  if (!link) {
    throw new AppError('No active caregiver link for this user', 403)
  }

  const dependent = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, name: true, email: true, timezone: true },
  })

  if (!dependent) {
    throw new AppError('Dependent user not found', 404)
  }

  req.user = dependent  // swap — all downstream services see dependent's userId
  next()
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add backend/src/middleware/actingAs.middleware.ts
git commit -m "feat(caregiver): add actingAs middleware for X-Acting-As header swap"
```

---

## Task 4: Caregiver invite email

**Files:**
- Modify: `backend/src/services/email.service.ts`

- [ ] **Step 1: Add sendCaregiverInviteEmail function**

At the end of `backend/src/services/email.service.ts`, add:

```typescript
/**
 * Sends a caregiver invite email to the dependent.
 * This is a transactional email — not subject to the daily notification cap.
 * @param to - Invited email address
 * @param caregiverName - Name of the person sending the invite
 * @param token - Invite token for the accept link
 * @returns true if sent, false if failed
 */
export async function sendCaregiverInviteEmail(
  to: string,
  caregiverName: string,
  token: string
): Promise<boolean> {
  const frontendUrl = process.env.FRONTEND_URL?.split(',')[0]?.trim() || 'http://localhost:3000'
  const acceptUrl = `${frontendUrl}/caregivers/accept/${token}`
  const registerUrl = `${frontendUrl}/register?invite=${token}`

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `${esc(caregiverName)} invited you to link accounts on Planner`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="margin-bottom:8px">You've been invited</h2>
        <p style="color:#555">${esc(caregiverName)} wants to help manage your Planner account.</p>
        <p style="color:#555">This link expires in 72 hours.</p>
        <a href="${acceptUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px">Accept invite</a>
        <p style="color:#888;font-size:13px">Don't have an account yet?
          <a href="${registerUrl}" style="color:#6366f1">Sign up and accept</a>
        </p>
        <p style="color:#aaa;font-size:12px">If you didn't expect this, you can ignore this email.</p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send caregiver invite email', error)
    return false
  }
  return true
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add backend/src/services/email.service.ts
git commit -m "feat(caregiver): add sendCaregiverInviteEmail utility"
```

---

## Task 5: Caregivers service

**Files:**
- Create: `backend/src/modules/caregivers/caregivers.service.ts`

- [ ] **Step 1: Create the service**

Create `backend/src/modules/caregivers/caregivers.service.ts`:

```typescript
import crypto from 'crypto'
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { sendCaregiverInviteEmail } from '../../services/email.service'

const INVITE_TTL_MS = 72 * 60 * 60 * 1000 // 72 hours

function generateToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

export async function sendInvite(caregiverId: string, email: string): Promise<void> {
  const caregiver = await prisma.user.findUnique({
    where: { id: caregiverId },
    select: { id: true, name: true, email: true },
  })
  if (!caregiver) throw new AppError('Caregiver not found', 404)

  if (caregiver.email === email) {
    throw new AppError('You cannot invite yourself', 400)
  }

  // 409 if ACTIVE link already exists
  const dependent = await prisma.user.findUnique({ where: { email } })
  if (dependent) {
    const active = await prisma.caregiverLink.findFirst({
      where: { caregiverId, dependentId: dependent.id, status: 'ACTIVE' },
    })
    if (active) throw new AppError('An active caregiver link already exists for this user', 409)
  }

  const expiresAt = new Date(Date.now() + INVITE_TTL_MS)
  const token = generateToken()

  // Resend if a PENDING invite already exists for same caregiverId + email
  const existing = await prisma.caregiverInvite.findFirst({
    where: { caregiverId, email, accepted: false },
  })

  if (existing) {
    await prisma.caregiverInvite.update({
      where: { id: existing.id },
      data: { token, expiresAt },
    })
  } else {
    await prisma.caregiverInvite.create({
      data: { caregiverId, email, token, expiresAt },
    })
  }

  await sendCaregiverInviteEmail(email, caregiver.name, token)
}

export async function acceptInvite(dependentId: string, token: string): Promise<void> {
  const invite = await prisma.caregiverInvite.findUnique({ where: { token } })

  if (!invite) throw new AppError('Invite not found', 404)
  if (invite.accepted) throw new AppError('This invite has already been used', 409)
  if (invite.expiresAt < new Date()) throw new AppError('This invite has expired. Ask your caregiver to resend it.', 410)

  const dependent = await prisma.user.findUnique({
    where: { id: dependentId },
    select: { email: true },
  })
  if (!dependent) throw new AppError('User not found', 404)
  if (dependent.email !== invite.email) {
    throw new AppError('This invite was sent to a different email address', 403)
  }

  // Atomically mark accepted + create/reactivate ACTIVE link.
  // Use upsert because a REVOKED link may already exist (@@unique([caregiverId, dependentId])).
  // create() would throw P2002 unique constraint in the re-invite-after-revoke scenario.
  await prisma.$transaction([
    prisma.caregiverInvite.update({
      where: { token },
      data: { accepted: true },
    }),
    prisma.caregiverLink.upsert({
      where: { caregiverId_dependentId: { caregiverId: invite.caregiverId, dependentId } },
      create: { caregiverId: invite.caregiverId, dependentId, status: 'ACTIVE' },
      update: { status: 'ACTIVE' },
    }),
  ])
}

export async function getLinks(userId: string) {
  const [managing, managedBy, pendingInvites] = await Promise.all([
    prisma.caregiverLink.findMany({
      where: { caregiverId: userId, status: 'ACTIVE' },
      include: { dependent: { select: { id: true, name: true, email: true } } },
    }),
    prisma.caregiverLink.findMany({
      where: { dependentId: userId, status: 'ACTIVE' },
      include: { caregiver: { select: { id: true, name: true, email: true } } },
    }),
    prisma.caregiverInvite.findMany({
      where: { caregiverId: userId, accepted: false, expiresAt: { gt: new Date() } },
      select: { id: true, email: true, expiresAt: true, createdAt: true },
    }),
  ])

  return { managing, managedBy, pendingInvites }
}

export async function revokeLink(callerId: string, linkId: string): Promise<void> {
  const link = await prisma.caregiverLink.findUnique({ where: { id: linkId } })
  if (!link) throw new AppError('Link not found', 404)
  if (link.caregiverId !== callerId && link.dependentId !== callerId) {
    throw new AppError('You do not have permission to revoke this link', 403)
  }
  if (link.status !== 'ACTIVE') throw new AppError('Link is not active', 400)

  await prisma.caregiverLink.update({ where: { id: linkId }, data: { status: 'REVOKED' } })
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/caregivers/caregivers.service.ts
git commit -m "feat(caregiver): add caregivers service (sendInvite, acceptInvite, getLinks, revokeLink)"
```

---

## Task 6: Caregivers schema + controller + router

**Files:**
- Create: `backend/src/modules/caregivers/caregivers.schema.ts`
- Create: `backend/src/modules/caregivers/caregivers.controller.ts`
- Create: `backend/src/modules/caregivers/caregivers.router.ts`

- [ ] **Step 1: Create Zod schemas**

Create `backend/src/modules/caregivers/caregivers.schema.ts`:

```typescript
import { z } from 'zod'

export const inviteSchema = z.object({
  email: z.string().email(),
})
// Note: the accept token comes from req.params (URL), not req.body — no Zod schema needed for it.
```

- [ ] **Step 2: Create controller**

Create `backend/src/modules/caregivers/caregivers.controller.ts`:

```typescript
import { Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { AppError } from '../../utils/errors'
import { successResponse } from '../../utils/apiResponse'
import * as caregiverService from './caregivers.service'

export async function inviteHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { email } = req.body as { email: string }
  await caregiverService.sendInvite(req.originalUser.id, email)
  res.status(201).json(successResponse(null, 'Invite sent'))
}

export async function acceptHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { token } = req.params
  // Uses originalUser.id (not req.user.id) because the dependent must accept as themselves.
  // Acting-as does not apply here — even if X-Acting-As were sent, we use the real caller's identity.
  await caregiverService.acceptInvite(req.originalUser.id, token)
  res.json(successResponse(null, 'Invite accepted'))
}

export async function getLinksHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  const links = await caregiverService.getLinks(req.originalUser.id)
  res.json(successResponse(links))
}

export async function revokeLinkHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  // Block if acting-as — must revoke as yourself
  if (req.headers['x-acting-as']) {
    throw new AppError('Cannot revoke a caregiver link while acting as another user', 403)
  }
  await caregiverService.revokeLink(req.originalUser.id, req.params.linkId)
  res.json(successResponse(null, 'Link revoked'))
}
```

- [ ] **Step 3: Create router**

Create `backend/src/modules/caregivers/caregivers.router.ts`:

```typescript
import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'
import { validate } from '../../middleware/validate.middleware'
import { inviteSchema } from './caregivers.schema'
import {
  inviteHandler,
  acceptHandler,
  getLinksHandler,
  revokeLinkHandler,
} from './caregivers.controller'

const router = Router()

// All routes require JWT auth. actingAs middleware also applied so originalUser is set.
router.use(asyncHandler(authMiddleware))
router.use(asyncHandler(actingAsMiddleware))

router.post('/invite', validate(inviteSchema), asyncHandler(inviteHandler))
router.post('/accept/:token', asyncHandler(acceptHandler))
router.get('/links', asyncHandler(getLinksHandler))
router.delete('/links/:linkId', asyncHandler(revokeLinkHandler))

export { router as caregiversRouter }
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/caregivers/
git commit -m "feat(caregiver): add caregivers schema, controller, and router"
```

---

## Task 7: Wire up in app.ts

**Files:**
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Register caregivers router in app.ts + add actingAs to all module routers**

**app.ts — add one import and one route registration:**

In `backend/src/app.ts`, add the import alongside other module router imports:

```typescript
import { caregiversRouter } from './modules/caregivers/caregivers.router'
```

Add the route registration alongside the other `app.use('/api/...')` lines:

```typescript
app.use('/api/caregivers', caregiversRouter)
```

**Do NOT add a global `app.use(actingAsMiddleware)` — this would fire before auth and crash on unauthenticated routes because `req.originalUser` would be undefined.**

**Per-router wiring — 7 existing routers:**

`actingAsMiddleware` must run inside each module router, immediately after `authMiddleware`, because only at that point is `req.originalUser` guaranteed to be set.

For each file listed below, add these two lines immediately after the existing `router.use(asyncHandler(authMiddleware))` line:

```typescript
import { actingAsMiddleware } from '../../middleware/actingAs.middleware'

// immediately after: router.use(asyncHandler(authMiddleware))
router.use(asyncHandler(actingAsMiddleware))
```

Files to update (all in `backend/src/modules/<name>/<name>.router.ts`):
- `tasks/tasks.router.ts`
- `goals/goals.router.ts`
- `medicines/medicines.router.ts`
- `habits/habits.router.ts`
- `analytics/analytics.router.ts`
- `notifications/notifications.router.ts`
- `reminders/reminders.router.ts`

The caregivers router already has this from Task 6 — do not add it again.

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Start dev server and smoke-test**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm run dev &
sleep 3
curl -s http://localhost:4000/api/caregivers/links -H "Authorization: Bearer invalid" | python3 -m json.tool
```

Expected: `{"success": false, "message": "No authentication token provided"}` (or similar 401).

Kill the dev server: `pkill -f "ts-node"`

- [ ] **Step 4: Commit**

```bash
git add backend/src/app.ts backend/src/modules/tasks/tasks.router.ts backend/src/modules/goals/goals.router.ts backend/src/modules/medicines/medicines.router.ts backend/src/modules/habits/habits.router.ts backend/src/modules/analytics/analytics.router.ts backend/src/modules/notifications/notifications.router.ts backend/src/modules/reminders/reminders.router.ts
git commit -m "feat(caregiver): register caregivers router and add actingAs middleware to all module routers"
```

---

## Task 8: Backend integration tests

**Files:**
- Create: `backend/src/modules/caregivers/caregivers.test.ts`

- [ ] **Step 1: Replace caregivers.test.ts with the full test suite**

Replace the stub file from Task 2 with the full test suite. Overwrite `backend/src/modules/caregivers/caregivers.test.ts`:

```typescript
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
    // Create invite directly in DB to avoid email side effect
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
    expect(res.status).toBe(200) // Returns dependent's tasks (empty is fine)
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
    // Create a task under the dependent's account directly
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
    // XP log should be for dependent, not caregiver
    const xpLogs = await testPrisma.xPLog.findMany({ where: { userId: dependentId } })
    expect(xpLogs.length).toBeGreaterThan(0)
    const caregiverXp = await testPrisma.xPLog.findMany({ where: { userId: caregiverId } })
    expect(caregiverXp).toHaveLength(0)
  })

  it('returns 403 when X-Acting-As points to a REVOKED link', async () => {
    // Revoke the existing ACTIVE link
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
    // Establish then revoke a link
    await testPrisma.caregiverLink.create({
      data: { caregiverId, dependentId, status: 'REVOKED' },
    })

    // Send invite again
    await api
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ email: 'dependent@test.com' })

    const invite = await testPrisma.caregiverInvite.findFirst({
      where: { caregiverId, email: 'dependent@test.com' },
    })
    expect(invite).not.toBeNull()

    // Accept invite — must not throw P2002 unique constraint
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
```

- [ ] **Step 2: Run the tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --testPathPattern="caregivers"
```

Expected: All tests PASS. (Email sends will fail silently in test env — that's fine as `sendCaregiverInviteEmail` returns `false` on error without throwing.)

- [ ] **Step 3: Run full test suite to verify no regressions**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test
```

Expected: All tests PASS.

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/caregivers/caregivers.test.ts
git commit -m "test(caregiver): add integration tests for all caregiver endpoints and actingAs middleware"
```

---

## Task 9: Frontend — caregiverStore

**Files:**
- Create: `frontend/src/store/caregiverStore.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/store/__tests__/caregiverStore.test.ts`:

```typescript
import { act, renderHook } from '@testing-library/react'
import { useCaregiverStore } from '../caregiverStore'

beforeEach(() => {
  useCaregiverStore.getState().setActingAs(null)
})

describe('caregiverStore', () => {
  it('defaults to null (Me)', () => {
    const { result } = renderHook(() => useCaregiverStore())
    expect(result.current.actingAs).toBeNull()
  })

  it('can set actingAs to a userId', () => {
    const { result } = renderHook(() => useCaregiverStore())
    act(() => result.current.setActingAs({ id: 'user-1', name: 'Alice' }))
    expect(result.current.actingAs).toEqual({ id: 'user-1', name: 'Alice' })
  })

  it('can clear actingAs', () => {
    const { result } = renderHook(() => useCaregiverStore())
    act(() => result.current.setActingAs({ id: 'user-1', name: 'Alice' }))
    act(() => result.current.setActingAs(null))
    expect(result.current.actingAs).toBeNull()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test -- --testPathPattern="caregiverStore" --watchAll=false
```

Expected: FAIL — `caregiverStore` not found.

- [ ] **Step 3: Create the store**

Create `frontend/src/store/caregiverStore.ts`:

```typescript
import { create } from 'zustand'

interface ActingAsUser {
  id: string
  name: string
}

interface CaregiverState {
  /** The dependent being managed. null = acting as yourself (Me). NOT persisted to localStorage. */
  actingAs: ActingAsUser | null
  setActingAs: (user: ActingAsUser | null) => void
}

export const useCaregiverStore = create<CaregiverState>()((set) => ({
  actingAs: null,
  setActingAs: (user) => set({ actingAs: user }),
}))
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test -- --testPathPattern="caregiverStore" --watchAll=false
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/store/caregiverStore.ts frontend/src/store/__tests__/caregiverStore.test.ts
git commit -m "feat(caregiver): add in-memory caregiverStore for actingAs state"
```

---

## Task 10: Frontend — caregiver service + hooks

**Files:**
- Create: `frontend/src/services/caregivers.service.ts`
- Create: `frontend/src/hooks/useCaregivers.ts`

- [ ] **Step 1: Create the service**

Create `frontend/src/services/caregivers.service.ts`:

```typescript
import { api } from '@/lib/api'

export interface CaregiverLink {
  id: string
  dependent?: { id: string; name: string; email: string }
  caregiver?: { id: string; name: string; email: string }
  status: string
}

export interface PendingInvite {
  id: string
  email: string
  expiresAt: string
  createdAt: string
}

export interface LinksResponse {
  managing: CaregiverLink[]
  managedBy: CaregiverLink[]
  pendingInvites: PendingInvite[]
}

export const caregiversService = {
  sendInvite: async (email: string): Promise<void> => {
    await api.post('/api/caregivers/invite', { email })
  },

  acceptInvite: async (token: string): Promise<void> => {
    await api.post(`/api/caregivers/accept/${token}`)
  },

  getLinks: async (): Promise<LinksResponse> => {
    const { data } = await api.get<{ data: LinksResponse }>('/api/caregivers/links')
    return data.data
  },

  revokeLink: async (linkId: string): Promise<void> => {
    // Uses the dedicated axios instance that omits X-Acting-As for this endpoint
    await api.delete(`/api/caregivers/links/${linkId}`)
  },
}
```

- [ ] **Step 2: Create the hooks**

Create `frontend/src/hooks/useCaregivers.ts`:

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { caregiversService } from '@/services/caregivers.service'
import { toast } from 'sonner'

export function useCaregiverLinks() {
  return useQuery({
    queryKey: ['caregiver-links'],
    queryFn: caregiversService.getLinks,
    staleTime: 30000,
  })
}

export function useSendCaregiverInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (email: string) => caregiversService.sendInvite(email),
    onSuccess: () => {
      toast.success('Invite sent')
      queryClient.invalidateQueries({ queryKey: ['caregiver-links'] })
    },
    onError: () => toast.error('Failed to send invite'),
  })
}

export function useAcceptCaregiverInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (token: string) => caregiversService.acceptInvite(token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['caregiver-links'] })
    },
  })
}

export function useRevokeCaregiverLink() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (linkId: string) => caregiversService.revokeLink(linkId),
    onSuccess: () => {
      toast.success('Link revoked')
      queryClient.invalidateQueries({ queryKey: ['caregiver-links'] })
    },
    onError: () => toast.error('Failed to revoke link'),
  })
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/services/caregivers.service.ts frontend/src/hooks/useCaregivers.ts
git commit -m "feat(caregiver): add caregiver service and React Query hooks"
```

---

## Task 11: Frontend — axios X-Acting-As injection

**Files:**
- Modify: `frontend/src/lib/api.ts`

- [ ] **Step 1: Read the current api.ts**

Read `frontend/src/lib/api.ts` to understand the current request interceptor.

- [ ] **Step 2: Add X-Acting-As header injection**

In the request interceptor (the one that adds `Authorization: Bearer ${token}`), add the following after the Authorization header line:

```typescript
import { useCaregiverStore } from '@/store/caregiverStore'

// Inside the request interceptor, after setting Authorization:
const actingAs = useCaregiverStore.getState().actingAs
// Omit X-Acting-As for DELETE /api/caregivers/links/* requests
const isRevoke =
  config.method === 'delete' && config.url?.includes('/api/caregivers/links/')
if (actingAs && !isRevoke) {
  config.headers['X-Acting-As'] = actingAs.id
}
```

- [ ] **Step 3: Write and run test for header injection**

Create `frontend/src/lib/__tests__/api.actingAs.test.ts`:

```typescript
import axios from 'axios'
import MockAdapter from 'axios-mock-adapter'
import { useCaregiverStore } from '@/store/caregiverStore'

// Import the configured axios instance
import { api } from '../api'

const mock = new MockAdapter(api)

afterEach(() => {
  mock.reset()
  useCaregiverStore.getState().setActingAs(null)
})

it('injects X-Acting-As header when actingAs is set', async () => {
  useCaregiverStore.getState().setActingAs({ id: 'dep-1', name: 'Alice' })
  mock.onGet('/api/tasks').reply((config) => {
    expect(config.headers?.['X-Acting-As']).toBe('dep-1')
    return [200, { data: { tasks: [] } }]
  })
  await api.get('/api/tasks')
})

it('omits X-Acting-As for DELETE /api/caregivers/links/:id', async () => {
  useCaregiverStore.getState().setActingAs({ id: 'dep-1', name: 'Alice' })
  mock.onDelete('/api/caregivers/links/link-1').reply((config) => {
    expect(config.headers?.['X-Acting-As']).toBeUndefined()
    return [200, {}]
  })
  await api.delete('/api/caregivers/links/link-1')
})

it('does not inject header when actingAs is null', async () => {
  mock.onGet('/api/tasks').reply((config) => {
    expect(config.headers?.['X-Acting-As']).toBeUndefined()
    return [200, { data: { tasks: [] } }]
  })
  await api.get('/api/tasks')
})
```

Install axios-mock-adapter if not present:

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm install --save-dev axios-mock-adapter
```

Run the test:

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test -- --testPathPattern="api.actingAs" --watchAll=false
```

Expected: PASS.

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/api.ts "frontend/src/lib/__tests__/api.actingAs.test.ts" frontend/package.json frontend/package-lock.json
git commit -m "feat(caregiver): inject X-Acting-As header in axios; omit for revoke requests; add header injection tests"
```

---

## Task 12: Frontend — AccountSwitcher + ActingAsBanner

**Files:**
- Create: `frontend/src/components/layout/AccountSwitcher.tsx`
- Create: `frontend/src/components/layout/ActingAsBanner.tsx`

- [ ] **Step 1: Create AccountSwitcher**

Create `frontend/src/components/layout/AccountSwitcher.tsx`:

```tsx
'use client'

import React from 'react'
import { useCaregiverStore } from '@/store/caregiverStore'
import { useCaregiverLinks } from '@/hooks/useCaregivers'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Users, ChevronDown } from 'lucide-react'

export function AccountSwitcher() {
  const { actingAs, setActingAs } = useCaregiverStore()
  const { data } = useCaregiverLinks()
  const dependents = data?.managing ?? []

  if (dependents.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
          <Users className="h-3.5 w-3.5" />
          {actingAs ? actingAs.name : 'Me'}
          <ChevronDown className="h-3 w-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Switch account</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setActingAs(null)}>
          <span className={actingAs === null ? 'font-semibold' : ''}>Me</span>
        </DropdownMenuItem>
        {dependents.map((link) => (
          <DropdownMenuItem
            key={link.id}
            onClick={() =>
              setActingAs({ id: link.dependent!.id, name: link.dependent!.name })
            }
          >
            <span className={actingAs?.id === link.dependent!.id ? 'font-semibold' : ''}>
              {link.dependent!.name}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
```

- [ ] **Step 2: Create ActingAsBanner**

Create `frontend/src/components/layout/ActingAsBanner.tsx`:

```tsx
'use client'

import React from 'react'
import { useCaregiverStore } from '@/store/caregiverStore'
import { Button } from '@/components/ui/button'
import { AlertCircle } from 'lucide-react'

export function ActingAsBanner() {
  const { actingAs, setActingAs } = useCaregiverStore()

  if (!actingAs) return null

  return (
    <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-indigo-600 px-4 py-2 text-sm text-white">
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 flex-shrink-0" />
        <span>Managing: <strong>{actingAs.name}</strong></span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="h-auto py-0.5 px-2 text-white hover:bg-indigo-500 hover:text-white"
        onClick={() => setActingAs(null)}
      >
        Switch back
      </Button>
    </div>
  )
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/layout/AccountSwitcher.tsx frontend/src/components/layout/ActingAsBanner.tsx
git commit -m "feat(caregiver): add AccountSwitcher dropdown and ActingAsBanner components"
```

---

## Task 13: Frontend — Caregivers page

**Files:**
- Create: `frontend/src/app/(app)/caregivers/page.tsx`

- [ ] **Step 1: Create the page**

Create `frontend/src/app/(app)/caregivers/page.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  useCaregiverLinks,
  useSendCaregiverInvite,
  useRevokeCaregiverLink,
} from '@/hooks/useCaregivers'
import { Users, Clock, UserMinus } from 'lucide-react'

export default function CaregiversPage() {
  const [inviteEmail, setInviteEmail] = useState('')
  const { data, isLoading } = useCaregiverLinks()
  const sendInvite = useSendCaregiverInvite()
  const revokeLink = useRevokeCaregiverLink()

  const managing = data?.managing ?? []
  const managedBy = data?.managedBy ?? []
  const pendingInvites = data?.pendingInvites ?? []

  function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!inviteEmail.trim()) return
    sendInvite.mutate(inviteEmail.trim(), { onSuccess: () => setInviteEmail('') })
  }

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading…</div>
  }

  return (
    <div className="p-4 md:p-6 max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">Family</h1>

      {/* Invite form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add a person to manage</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleInvite} className="flex gap-2">
            <Input
              type="email"
              placeholder="their@email.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" disabled={sendInvite.isPending}>
              {sendInvite.isPending ? 'Sending…' : 'Invite'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* People I manage */}
      {managing.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" /> People I manage
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {managing.map((link) => (
              <div key={link.id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{link.dependent!.name}</p>
                  <p className="text-xs text-muted-foreground">{link.dependent!.email}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => revokeLink.mutate(link.id)}
                >
                  <UserMinus className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Managed by */}
      {managedBy.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Managing my account</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {managedBy.map((link) => (
              <div key={link.id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{link.caregiver!.name}</p>
                  <p className="text-xs text-muted-foreground">{link.caregiver!.email}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => revokeLink.mutate(link.id)}
                >
                  Remove
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Pending invites */}
      {pendingInvites.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4" /> Pending invites
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingInvites.map((invite) => (
              <div key={invite.id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm">{invite.email}</p>
                  <p className="text-xs text-muted-foreground">
                    Expires {new Date(invite.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">Pending</Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs"
                    onClick={() => sendInvite.mutate(invite.email)}
                    disabled={sendInvite.isPending}
                  >
                    Resend
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {managing.length === 0 && managedBy.length === 0 && pendingInvites.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">
          No linked accounts yet. Invite someone above.
        </p>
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
git add "frontend/src/app/(app)/caregivers/page.tsx"
git commit -m "feat(caregiver): add caregivers management page"
```

---

## Task 14: Frontend — Invite acceptance page

**Files:**
- Create: `frontend/src/app/(auth)/caregivers/accept/[token]/page.tsx`

- [ ] **Step 1: Create the acceptance page**

Create `frontend/src/app/(auth)/caregivers/accept/[token]/page.tsx`:

```tsx
'use client'

import React, { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAcceptCaregiverInvite } from '@/hooks/useCaregivers'
import { useAuthStore } from '@/store/authStore'

export default function AcceptCaregiverInvitePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const accessToken = useAuthStore((s) => s.accessToken)
  const acceptMutation = useAcceptCaregiverInvite()
  const [accepted, setAccepted] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!accessToken) {
      router.replace(`/login?redirect=/caregivers/accept/${token}`)
    }
  }, [accessToken, token, router])

  function handleAccept() {
    acceptMutation.mutate(token, {
      onSuccess: () => {
        setAccepted(true)
        setTimeout(() => router.push('/dashboard'), 1500)
      },
      onError: (err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Failed to accept invite'
        setErrorMsg(msg)
      },
    })
  }

  if (!accessToken) return null // redirecting

  if (accepted) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-sm text-center">
          <CardContent className="pt-8 pb-6">
            <p className="text-lg font-semibold">✓ Linked! Redirecting…</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (errorMsg) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-sm text-center">
          <CardHeader>
            <CardTitle>Invite error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">{errorMsg}</p>
            <Button variant="outline" onClick={() => router.push('/dashboard')}>
              Go to dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Accept invite</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Someone has invited you to let them manage your Planner account.
          </p>
          <Button
            className="w-full"
            onClick={handleAccept}
            disabled={acceptMutation.isPending}
          >
            {acceptMutation.isPending ? 'Accepting…' : 'Accept invite'}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => router.push('/dashboard')}>
            Decline
          </Button>
        </CardContent>
      </Card>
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
git add "frontend/src/app/(auth)/caregivers/"
git commit -m "feat(caregiver): add invite acceptance page at /caregivers/accept/[token]"
```

---

## Task 15: Frontend — Register with invite + layout wiring

**Files:**
- Modify: `frontend/src/app/(auth)/register/page.tsx`
- Modify: `frontend/src/components/auth/RegisterForm.tsx`
- Modify: `frontend/src/app/(app)/layout.tsx`
- Modify: `frontend/src/components/layout/Sidebar.tsx`

- [ ] **Step 1: Read current register/page.tsx**

Read `frontend/src/app/(auth)/register/page.tsx` to understand how to pass props down.

- [ ] **Step 2: Pass invite token from searchParams to RegisterForm**

In `frontend/src/app/(auth)/register/page.tsx`, add `searchParams` to the page props and pass `inviteToken` to `RegisterForm`:

```tsx
import { RegisterForm } from '@/components/auth/RegisterForm'

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>
}) {
  const { invite } = await searchParams
  return <RegisterForm inviteToken={invite} />
}
```

- [ ] **Step 3: Update RegisterForm to handle inviteToken**

In `frontend/src/components/auth/RegisterForm.tsx`:

1. Add `inviteToken?: string` to props interface.
2. If `inviteToken` is set, pre-fill the email field from the token. Because the email is in the invite (server-side), we need to look it up or just let the user fill it — the simplest approach is to trust they arrived via the email link and not pre-fill. The accept endpoint validates email match server-side.
3. After successful registration, if `inviteToken` is present, call `caregiversService.acceptInvite(inviteToken)` before redirecting.

```typescript
// Add to RegisterForm props:
interface RegisterFormProps {
  inviteToken?: string
}

// In the form submit handler, after loginStore(result.user, result.accessToken, result.refreshToken):
if (inviteToken) {
  try {
    await caregiversService.acceptInvite(inviteToken)
  } catch {
    // non-fatal — user is registered, invite may have expired
  }
}
router.push('/dashboard')
```

- [ ] **Step 4: Add ActingAsBanner to app layout**

In `frontend/src/app/(app)/layout.tsx`, import and add `ActingAsBanner` at the top of the layout, before the sidebar/main content:

```tsx
import { ActingAsBanner } from '@/components/layout/ActingAsBanner'
import { AccountSwitcher } from '@/components/layout/AccountSwitcher'

// In the JSX, add before the main flex container:
<ActingAsBanner />
```

Add `AccountSwitcher` to the `TopNav` area (or alongside it in the header). Check where `TopNav` is rendered and add `<AccountSwitcher />` next to it.

- [ ] **Step 5: Add "Family" nav link to Sidebar**

In `frontend/src/components/layout/Sidebar.tsx`, add to `navItems` (after Analytics, before Profile):

```typescript
import { Users } from 'lucide-react'

// In navItems array:
{ href: '/caregivers', label: 'Family', icon: Users },
```

- [ ] **Step 6: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 7: Run all frontend tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test -- --watchAll=false
```

Expected: PASS — no regressions.

- [ ] **Step 8: Commit**

```bash
git add "frontend/src/app/(auth)/register/page.tsx" frontend/src/components/auth/RegisterForm.tsx "frontend/src/app/(app)/layout.tsx" frontend/src/components/layout/Sidebar.tsx
git commit -m "feat(caregiver): wire up layout banner, account switcher, sidebar link, and register+invite flow"
```

---

## Verification

After all tasks complete:

1. **TypeScript:** `cd frontend && npx tsc --noEmit` — 0 errors; `cd backend && npx tsc --noEmit` — 0 errors
2. **Tests:** `cd backend && npm test` — all pass; `cd frontend && npm test` — all pass
3. **Manual flow:**
   - User A invites User B via `/caregivers` page → B receives email
   - B clicks accept link → logs in → confirms → redirected to `/dashboard`
   - A opens account switcher → sees B → selects B → blue banner appears
   - A creates a task under B's account → task appears in B's `/tasks`
   - A completes a task under B → XP accrues to B (visible on B's `/profile`)
   - A goes to revoke link → link removed → switcher no longer shows B
   - Refresh while acting-as → resets to Me (in-memory only)
