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

**Pattern:** `Project` + `ProjectMember` tables, two nullable fields added to existing `Task` model. Role enforcement via middleware on project routes. Token-based email invites (same pattern as Feature A). Personal task list query extended to include assigned project tasks.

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
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  members     ProjectMember[]
  tasks       Task[]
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
  id        String   @id @default(cuid())
  projectId String
  project   Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  invitedBy String
  inviter   User     @relation("ProjectInvites", fields: [invitedBy], references: [id], onDelete: Cascade)
  email     String
  role      ProjectRole @default(MEMBER)
  token     String   @unique
  expiresAt DateTime
  accepted  Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([token])
  @@index([projectId])
}
```

### Changes to existing `Task` model

Two new nullable fields:

```prisma
projectId  String?
project    Project? @relation(fields: [projectId], references: [id], onDelete: Cascade)
assigneeId String?
assignee   User?    @relation("AssignedTasks", fields: [assigneeId], references: [id], onDelete: SetNull)
```

### Changes to `User`

```prisma
projectMemberships ProjectMember[]
assignedTasks      Task[]          @relation("AssignedTasks")
projectInvites     ProjectInvite[] @relation("ProjectInvites")
```

---

## Backend

### New module: `projects`

#### Project CRUD

| Method | Endpoint | Role required | Description |
|--------|----------|---------------|-------------|
| POST | `/api/projects` | authenticated | Create project. Creator auto-added as OWNER. |
| GET | `/api/projects` | authenticated | List projects where I am a member (any role). Excludes ARCHIVED unless `?status=archived`. |
| GET | `/api/projects/:id` | member | Project detail + member list. |
| PATCH | `/api/projects/:id` | OWNER | Update name, description, status. |
| DELETE | `/api/projects/:id` | OWNER | Delete project and cascade all project tasks. |

#### Member management

| Method | Endpoint | Role required | Description |
|--------|----------|---------------|-------------|
| POST | `/api/projects/:id/members/invite` | OWNER | Invite by email with role. 72h token. Resend if PENDING. 409 if already member. |
| POST | `/api/projects/accept/:token` | none (public) | Accept invite. Creates `ProjectMember`. Signup flow if email unregistered. |
| PATCH | `/api/projects/:id/members/:userId` | OWNER | Change member role. Cannot demote last OWNER. |
| DELETE | `/api/projects/:id/members/:userId` | OWNER or self | Remove member or leave project. Blocks if last OWNER (must transfer first). |

#### Project task routes

| Method | Endpoint | Role required | Description |
|--------|----------|---------------|-------------|
| GET | `/api/projects/:id/tasks` | MEMBER or OWNER or VIEWER | List tasks where `projectId = id`. |
| POST | `/api/projects/:id/tasks` | MEMBER or OWNER | Create task in project. `assigneeId` must be a project member. |

#### Changes to existing tasks module

- `GET /api/tasks` personal list query changes to:
  ```sql
  WHERE (assigneeId = me) OR (userId = me AND projectId IS NULL)
  ```
- `POST /api/tasks` without `projectId` → personal task (projectId stays NULL)
- `PATCH /api/tasks/:id` — if task has `projectId`, enforce MEMBER/OWNER role check
- `assigneeId` validated against `ProjectMember` at service level → 400 if not a member

### Role enforcement middleware

```ts
// Pseudocode — applied to all /api/projects/:id/* routes
const membership = await prisma.projectMember.findUnique({
  where: { projectId_userId: { projectId, userId: req.userId } }
})
if (!membership) throw new AppError('Not a project member', 403)
req.projectRole = membership.role
// Route handlers then check req.projectRole as needed
```

### XP / streak

No changes. `completeTask` uses `req.userId` (the person marking done) — XP and streak accrue to the completer, who is the assignee completing their own assigned task.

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
- `TaskFilters` for search/priority/status (same component, no status hiding needed here)
- Hidden for VIEWERs: New Task button, edit/delete controls

**Members tab**
- List of members with role badges
- "Invite" button (OWNER only) → email + role selector
- Role dropdown per member (OWNER only)
- "Remove" button per member (OWNER only); "Leave" for self (any role, blocked if last OWNER)

**Project settings** (OWNER only — gear icon in header)
- Rename, edit description, archive, delete (with confirmation dialog)

### Personal task list changes

- Assigned project tasks appear inline with a small project name pill tag
- Clicking the tag navigates to `/projects/:id`
- No other changes to the existing task list UI or filters

### Invite acceptance: `/projects/accept/:token`

- Public page, same pattern as caregiver invites
- Shows project name and inviter name
- Signup form pre-filled with invited email if not logged in
- Auto-joins on completion, redirects to `/projects/:id`

---

## Edge Cases

| Scenario | Behaviour |
|----------|-----------|
| Last OWNER tries to leave/be removed | 400 — must transfer OWNER role first |
| Assigning task to non-member | 400 at service level |
| Member removed, has assigned tasks | Tasks retain `assigneeId`. Member loses project access; OWNER can reassign. |
| Project deleted | Cascade deletes all project tasks. Personal tasks of members unaffected. |
| VIEWER tries to create/edit/delete task | 403 from role middleware. Controls hidden in UI. |
| Duplicate invite (PENDING exists) | Resend email, no new row |
| Duplicate invite (already member) | 409 |
| Personal task appearing in project | Never — `GET /api/projects/:id/tasks` always filters `projectId = id` |
| Project task in personal list | Only if `assigneeId = me`. Creator sees it in project view; if not assignee, not in personal list. |
| XP on project task completion | Accrues to completer (assignee) only. Creator gets no XP if different person. |

---

## Testing

- Unit: `projects.service.ts` — CRUD, invite flow, role validation, last-owner guard, assignee membership check
- Integration: full invite → accept → task creation → completion → XP awarded; VIEWER 403 on mutation; personal list isolation
- Frontend: project list renders; task card shows project tag in personal list; VIEWER sees no edit controls; account switcher unaffected by projects
