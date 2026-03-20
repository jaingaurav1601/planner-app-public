# Team Projects — Design Spec

**Date:** 2026-03-20
**Status:** Approved

---

## Overview

Allow small teams (2–5 people) to collaborate on shared projects. Each project has its own task list, membership, and role-based permissions. Assigned tasks appear in both the project view and the assignee's personal task list. Completing a project task counts toward the assignee's personal XP and streak.

**Not in scope:** sprints, boards/kanban within projects (projects use the existing list view), project-level analytics, billing/org tiers, task migration from personal → project.

---

## Core principle

A task is **either** personal (`projectId IS NULL`) or a project task (`projectId SET`) — never both. Personal tasks never appear in project views. No retroactive reassignment of a personal task to a project.

---

## Architecture

**Pattern:** `Project` + `ProjectMember` tables, two nullable fields added to existing `Task` model. Role enforcement middleware on project routes. Token-based email invites. Personal task list query extended to include assigned project tasks. Task mutations (PATCH/DELETE) go through the existing `/api/tasks/:id` module, which checks project role when `task.projectId` is set.

---

## Schema

### New models

```prisma
enum ProjectRole {
  OWNER    // invite/remove members, edit/delete project
  MEMBER   // full task CRUD within project
  VIEWER   // read-only
}

enum ProjectStatus {
  ACTIVE
  ARCHIVED
}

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
  token     String      @unique   // @unique implicitly creates an index — no @@index([token]) needed
  expiresAt DateTime
  accepted  Boolean     @default(false)
  createdAt DateTime    @default(now())

  @@index([projectId])
  @@index([projectId, email])  // for duplicate-invite lookup (WHERE projectId=? AND email=? AND accepted=false)
}
```

### Changes to existing `Task` model

Two new nullable fields plus two new indexes.

**`userId` semantics for project tasks:** The existing `Task.userId` (non-nullable) continues to hold the ID of the user who *created* the task — the OWNER or MEMBER who called `POST /api/projects/:id/tasks`. It is **not** set to the assignee. This preserves cascade-delete safety (if an assignee leaves the platform, `userId` is unaffected) and is consistent with the personal-task convention where `userId = creator`.


```prisma
projectId  String?
project    Project? @relation(fields: [projectId], references: [id], onDelete: Cascade)
assigneeId String?
assignee   User?    @relation("AssignedTasks", fields: [assigneeId], references: [id], onDelete: SetNull)

@@index([projectId])    // for GET /api/projects/:id/tasks
@@index([assigneeId])   // for personal list WHERE assigneeId = me
```

### Changes to `User`

```prisma
projectMemberships  ProjectMember[]
assignedTasks       Task[]           @relation("AssignedTasks")
projectInvitesSent  ProjectInvite[]  @relation("ProjectInvitesSent")
projectsCreated     Project[]        @relation("ProjectsCreated")
```

---

## Backend

### New module: `projects`

#### Project CRUD

| Method | Endpoint | Role required | Description |
|--------|----------|---------------|-------------|
| POST | `/api/projects` | authenticated | Create project. Creator auto-added as OWNER. Sets `createdById`. |
| GET | `/api/projects` | authenticated | List projects where I am a member (any role). Excludes ARCHIVED unless `?status=archived`. |
| GET | `/api/projects/:id` | member | Project detail + member list. Includes `createdBy.name` for display. |
| PATCH | `/api/projects/:id` | OWNER | Update name, description, status. |
| DELETE | `/api/projects/:id` | OWNER | Delete project and cascade all project tasks. |

#### Member management

| Method | Endpoint | Role required | Description |
|--------|----------|---------------|-------------|
| POST | `/api/projects/:id/members/invite` | OWNER | Invite by email with role. 72h token. Resend (update token + expiry) if pending invite exists (`accepted = false AND expiresAt > now()`). 409 if already member. |
| PATCH | `/api/projects/:id/members/:userId` | OWNER | Change member role. Cannot demote last OWNER. Self-demotion (OWNER demoting themselves) is permitted when ≥2 OWNERs exist. |
| DELETE | `/api/projects/:id/members/:userId` | OWNER or self | Remove member or leave project. Blocks if last OWNER (must transfer first). |

#### Project task routes

| Method | Endpoint | Role required | Description |
|--------|----------|---------------|-------------|
| GET | `/api/projects/:id/tasks` | any member | List tasks where `projectId = id`. |
| POST | `/api/projects/:id/tasks` | MEMBER or OWNER | Create task in project. `assigneeId` must be a project member (validated at service layer → 400 if not). |

#### Invite acceptance — separate prefix to avoid route collision

**Route: `POST /api/project-invites/accept/:token`** (not under `/api/projects/:id/*` to avoid the `:id` middleware capturing `"accept"` as a project ID).

- Auth: **JWT required** — dependent must be logged in.
- Validates token not expired and `req.userId.email === invite.email` (403 on mismatch).
- In a single transaction: sets `invite.accepted = true`, creates `ProjectMember` with the invite's role.
- Re-presenting an already-accepted token → 409.
- Unregistered user path: invite email contains a "Sign up and join" link → `/register?projectInvite=:token`. On registration completion, auto-calls the accept endpoint. Token atomicity: `accepted = true` is set in the same transaction as `ProjectMember` creation — no window for reuse.

#### Changes to existing tasks module

- `GET /api/tasks` personal list query changes to:
  ```sql
  WHERE (assigneeId = me) OR (userId = me AND projectId IS NULL)
  ```
- `POST /api/tasks` without `projectId` → personal task (projectId stays NULL).
- `PATCH /api/tasks/:id` — if task has `projectId`:
  - Fetch task's project membership for `req.userId`.
  - VIEWER → 403.
  - MEMBER or OWNER → allow update.
  - Accepted fields include `assigneeId` (new). Updating `assigneeId` applies the same "must be a project member" validation as on creation.
- `DELETE /api/tasks/:id` — same role check as PATCH; VIEWER → 403.

### Role enforcement middleware

Applied to all `/api/projects/:id/*` routes. **Registered after `/api/project-invites/*`** to prevent route collision:

```ts
// Pseudocode
const membership = await prisma.projectMember.findUnique({
  where: { projectId_userId: { projectId, userId: req.userId } }
})
if (!membership) throw new AppError('Not a project member', 403)
req.projectRole = membership.role
// Route handlers check req.projectRole as needed
```

### XP / streak

Project task completion earns **`PRODUCTIVITY` XP** (same as regular task completion). No changes to the XP service. `completeTask` uses `req.userId` (the completer/assignee) — XP and streak accrue to that user only. The existing XP award mechanism for task completion is reused without schema changes to `XPReason`.

### Pending invites

`GET /api/projects/:id` returns the full member list **plus** pending invites (rows where `accepted = false AND expiresAt > now()`). No separate endpoint is needed. Expired or accepted invites are excluded from the response. Cancelling a pending invite is out of scope — invites expire naturally after 72h.

---

## Frontend

### Projects page: `/projects`

- List of projects I'm a member of, with role badge (Owner / Member / Viewer) and member avatar stack
- "New Project" button → name + description → creates, redirects to project view
- Archived projects in a collapsible section at the bottom
- Sidebar nav: "Projects" with folder icon, between Tasks and Goals

### Project view: `/projects/:id`

**Tabs: Tasks | Members**

**Tasks tab**
- Task list scoped to `projectId`, reuses existing `TaskList` + `TaskCard` components
- "New Task" button pre-fills `projectId`; assignee dropdown shows project members
- Each `TaskCard` shows assignee avatar
- `TaskFilters` for search/priority/status
- Hidden for VIEWERs: New Task button, edit/delete controls on `TaskCard`

**Members tab**
- List of members with role badges
- Pending invites shown with expiry
- "Invite" button (OWNER only) → email + role selector
- Role dropdown per member (OWNER only)
- "Remove" button per member (OWNER only); "Leave" for self (any role, blocked if last OWNER)

**Project settings** (OWNER only — gear icon in header)
- Rename, edit description, archive, delete (with confirmation dialog)
- "Transfer ownership" → promote another MEMBER to OWNER before leaving

### Personal task list changes

- Assigned project tasks appear inline with a small project name pill tag
- Clicking the tag navigates to `/projects/:id`
- No other changes to the existing task list UI or filters

### Invite acceptance: `/project-invite/accept/:token`

- Requires login — if not logged in, redirects to `/login?redirect=/project-invite/accept/:token`
- Shows project name and inviter name (from token lookup, no auth required for that GET)
- Already logged in: confirmation screen + one-click accept → redirects to `/projects/:id`
- Expired token: error with "ask the project owner to resend" message
- Already-accepted token: "This invite has already been used" message

### Registration + accept: `/register?projectInvite=:token`

- Signup form pre-filled with invited email (read-only)
- On registration, auto-calls `POST /api/project-invites/accept/:token`, redirects to `/projects/:id`

---

## Edge Cases

| Scenario | Behaviour |
|----------|-----------|
| Last OWNER tries to leave/be removed | 400 — must transfer OWNER role first |
| Assigning task to non-member on create | 400 at service level |
| Updating `assigneeId` to non-member on PATCH | 400 at service level |
| Member removed, has assigned tasks | Tasks retain `assigneeId`. Member loses project access; OWNER can reassign via `PATCH /api/tasks/:id` with new `assigneeId`. |
| Project deleted | Cascade deletes all project tasks. Personal tasks of members unaffected. |
| VIEWER tries to create/edit/delete task | 403 from role check. Controls hidden in UI. |
| Duplicate invite (PENDING exists) | Update token + expiry, resend email, no new row |
| Duplicate invite (already member) | 409 |
| Already-accepted token | 409 |
| Personal task appearing in project | Never — `GET /api/projects/:id/tasks` always filters `projectId = id` |
| Project task in personal list | Only if `assigneeId = me`. Creator with no assignment sees it only in project view. |
| XP on project task completion | `PRODUCTIVITY` track, accrues to completer (assignee) only |
| `/api/projects/accept` route collision | Avoided — acceptance lives at `/api/project-invites/accept/:token`, registered before project `:id` routes |

---

## Testing

- Unit: `projects.service.ts` — CRUD, invite flow, role validation, last-owner guard, assignee membership check on create and PATCH, token atomicity
- Integration: full invite → accept → task creation → completion → PRODUCTIVITY XP awarded; VIEWER 403 on mutation; personal list isolation; `GET /api/tasks` returns assigned project tasks; accepted token rejected on reuse
- Frontend: project list renders; task card shows project tag in personal list; VIEWER sees no edit controls; invite acceptance redirects correctly
