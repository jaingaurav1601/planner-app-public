# Code Cleanup + Docs Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate `as any` casts, extract magic constants, add a logger utility, verify validation coverage, write JSDoc on all service functions, and add README files for backend and frontend.

**Architecture:** Two independent tracks — code quality fixes (all in `backend/src/`) and documentation additions (JSDoc + README files). All changes are non-breaking: existing tests must continue to pass after every task. No new features, no structural refactoring.

**Tech Stack:** TypeScript, Prisma, Express, Next.js 16, Jest

---

## Prerequisites

Before starting any task, handle the unstaged change in `backend/src/app.ts`:

```bash
cd "/Users/gauravjain/ai-projects/planner app"
git status
```

If `backend/src/app.ts` is modified, commit it separately:

```bash
git add backend/src/app.ts
git commit -m "chore: commit pending app.ts changes"
```

Or revert it if the change is unintentional:

```bash
git checkout backend/src/app.ts
```

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `backend/src/constants/time.ts` | Create | Named constants replacing inline magic numbers |
| `backend/src/utils/logger.ts` | Create | Structured logger replacing `console.log/error` |
| `backend/src/modules/tasks/tasks.service.ts` | Modify | Replace `as any` → `TaskStatus`, `Priority` |
| `backend/src/modules/goals/goals.service.ts` | Modify | Replace `as any` → `GoalType`, `GoalStatus` |
| `backend/src/modules/habits/habits.service.ts` | Modify | Replace `86400000` with `MS_PER_DAY`; add JSDoc |
| `backend/src/modules/streaks/streaks.service.ts` | Modify | Replace `take: 400` and `getDay() === 1`; add JSDoc |
| `backend/src/modules/analytics/analytics.controller.ts` | Modify | Replace `86400000` with `MS_PER_DAY` |
| `backend/src/services/email.service.ts` | Modify | Replace `console.error` with `logger.error` |
| `backend/src/modules/cron/cron.router.ts` | Modify | Replace `console.error` with `logger.error` |
| `backend/src/modules/reminders/reminders.service.ts` | Modify | Replace `console.error` with `logger.error`; add JSDoc |
| `backend/src/middleware/error.middleware.ts` | Modify | Replace `console.error` with `logger.error` |
| `backend/src/index.ts` | Modify | Replace `console.log` with `logger.info` |
| `backend/src/modules/analytics/analytics.service.ts` | Modify | Add JSDoc |
| `backend/src/modules/goals/goals.service.ts` | Modify | Add JSDoc (same file as `as any` fix) |
| `backend/src/modules/tasks/tasks.service.ts` | Modify | Add JSDoc (same file as `as any` fix) |
| `backend/src/modules/notifications/notifications.service.ts` | Modify | Add JSDoc |
| `backend/README.md` | Create | Backend setup, env vars, migrations, testing, endpoints |
| `frontend/README.md` | Create | Frontend setup, folder structure, key patterns |

---

## Task 1: Create constants file and replace magic numbers

**Files:**
- Create: `backend/src/constants/time.ts`
- Modify: `backend/src/modules/habits/habits.service.ts:16`
- Modify: `backend/src/modules/streaks/streaks.service.ts:68,159`
- Modify: `backend/src/modules/analytics/analytics.controller.ts:64`

- [ ] **Step 1: Verify tests pass before making changes**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --watchAll=false 2>&1 | tail -5
```

Expected: All tests passing.

- [ ] **Step 2: Create the constants file**

Create `backend/src/constants/time.ts`:

```ts
/** Milliseconds in one day. Used for date arithmetic. */
export const MS_PER_DAY = 86_400_000

/** Number of recent days to fetch when computing streaks (~13 months). */
export const STREAK_HISTORY_DAYS = 400

/** Day-of-week index for Monday in JS Date (0 = Sunday). */
export const MONDAY = 1
```

- [ ] **Step 3: Replace magic numbers in habits.service.ts**

In `backend/src/modules/habits/habits.service.ts`, add the import and replace the inline number:

Add to imports:
```ts
import { MS_PER_DAY } from '../../constants/time'
```

Change line 16:
```ts
// Before:
const expectedDate = today - i * 86400000
// After:
const expectedDate = today - i * MS_PER_DAY
```

- [ ] **Step 4: Replace magic numbers in streaks.service.ts**

In `backend/src/modules/streaks/streaks.service.ts`, add the import:
```ts
import { STREAK_HISTORY_DAYS, MONDAY } from '../../constants/time'
```

Change line 68 (`take: 400`):
```ts
// Before:
take: 400, // ~1 year
// After:
take: STREAK_HISTORY_DAYS,
```

Change line 159 (`getDay() === 1`):
```ts
// Before:
const isMonday = now.getDay() === 1
// After:
const isMonday = now.getDay() === MONDAY
```

- [ ] **Step 5: Replace magic number in analytics.controller.ts**

In `backend/src/modules/analytics/analytics.controller.ts`, find the line (around line 64):
```ts
const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 86400000)
```

Add import:
```ts
import { MS_PER_DAY } from '../../constants/time'
```

Change to:
```ts
const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * MS_PER_DAY)
```

- [ ] **Step 6: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit 2>&1 | head -20
```

Expected: 0 errors.

- [ ] **Step 7: Verify tests still pass**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --watchAll=false 2>&1 | tail -5
```

Expected: Same pass count as before, 0 failures.

- [ ] **Step 8: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/constants/time.ts backend/src/modules/habits/habits.service.ts backend/src/modules/streaks/streaks.service.ts backend/src/modules/analytics/analytics.controller.ts && git commit -m "refactor: extract magic constants to backend/src/constants/time.ts"
```

---

## Task 2: Create logger utility and replace console calls

**Files:**
- Create: `backend/src/utils/logger.ts`
- Modify: `backend/src/services/email.service.ts`
- Modify: `backend/src/modules/cron/cron.router.ts`
- Modify: `backend/src/modules/reminders/reminders.service.ts`
- Modify: `backend/src/middleware/error.middleware.ts`
- Modify: `backend/src/index.ts`

- [ ] **Step 1: Create the logger utility**

Create `backend/src/utils/logger.ts`:

```ts
export const logger = {
  info: (context: string, message: string, data?: unknown): void => {
    if (data !== undefined) {
      console.log(`[${context}] ${message}`, data)
    } else {
      console.log(`[${context}] ${message}`)
    }
  },
  error: (context: string, message: string, err?: unknown): void => {
    const detail = err instanceof Error ? err.message : err
    console.error(`[${context}] ${message}`, ...(detail !== undefined ? [detail] : []))
  },
}
```

- [ ] **Step 2: Replace console calls in each file**

Read each file first, then replace. For each file, the pattern is:
```ts
import { logger } from '<relative-path>/utils/logger'
```

**`backend/src/services/email.service.ts`** — find `console.error('[email]...` and replace:
```ts
// Before: console.error(`[email] Failed to send email:`, err)
// After:
logger.error('email', 'Failed to send email', err)
```
Import path: `'../utils/logger'`

**`backend/src/modules/cron/cron.router.ts`** — find any `console.error` calls:
```ts
// Replace: console.error('[cron/...] ...', err)
// With:    logger.error('cron', '...', err)
```
Import path: `'../../utils/logger'`

**`backend/src/modules/reminders/reminders.service.ts`** — line 76:
```ts
// Before: console.error(`[reminders] Failed to process reminder ${reminder.id}:`, err)
// After:
logger.error('reminders', `Failed to process reminder ${reminder.id}`, err)
```
Import path: `'../../utils/logger'`

**`backend/src/middleware/error.middleware.ts`** — find `console.error(err)`:
```ts
// Before: console.error(err)
// After:
logger.error('server', 'Unhandled error', err)
```
Import path: `'../utils/logger'`

**`backend/src/index.ts`** — find `console.log` for server startup:
```ts
// Before: console.log(`[...] Server running on port ...`)
// After:
logger.info('server', `Server running on port ${PORT}`)
```
Import path: `'./utils/logger'`

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit 2>&1 | head -20
```

Expected: 0 errors.

- [ ] **Step 4: Verify tests still pass**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --watchAll=false 2>&1 | tail -5
```

Expected: All tests passing.

- [ ] **Step 5: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/utils/logger.ts backend/src/services/email.service.ts backend/src/modules/cron/cron.router.ts backend/src/modules/reminders/reminders.service.ts backend/src/middleware/error.middleware.ts backend/src/index.ts && git commit -m "refactor: add logger utility, replace console calls in backend"
```

---

## Task 3: Fix `as any` casts in tasks.service.ts

**Files:**
- Modify: `backend/src/modules/tasks/tasks.service.ts`

The Prisma-generated enums are `TaskStatus` and `Priority` (not `TaskPriority`). Import them from `@prisma/client`.

- [ ] **Step 1: Add Prisma enum imports**

In `backend/src/modules/tasks/tasks.service.ts`, the existing import is:
```ts
import { Prisma } from '@prisma/client'
```

Change to:
```ts
import { Prisma, TaskStatus, Priority } from '@prisma/client'
```

- [ ] **Step 2: Replace all `as any` casts**

There are 5 occurrences:

**Line 40** (`getTasks` filter):
```ts
// Before:
if (status) where.status = status as any
// After:
if (status) where.status = status as TaskStatus
```

**Line 41** (`getTasks` filter):
```ts
// Before:
if (priority) where.priority = priority as any
// After:
if (priority) where.priority = priority as Priority
```

**Line 99** (`createTask` data):
```ts
// Before:
priority: (data.priority as any) ?? 'MEDIUM',
// After:
priority: (data.priority as Priority) ?? Priority.MEDIUM,
```

**Line 130** (`updateTask` data):
```ts
// Before:
...(data.priority !== undefined && { priority: data.priority as any }),
// After:
...(data.priority !== undefined && { priority: data.priority as Priority }),
```

**Line 131** (`updateTask` data):
```ts
// Before:
...(data.status !== undefined && { status: data.status as any }),
// After:
...(data.status !== undefined && { status: data.status as TaskStatus }),
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit 2>&1 | head -20
```

Expected: 0 errors.

- [ ] **Step 4: Run the tasks tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --testPathPattern=tasks --watchAll=false 2>&1 | tail -10
```

Expected: All tasks tests pass.

- [ ] **Step 5: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/tasks/tasks.service.ts && git commit -m "refactor: replace as any with Prisma enum types in tasks.service.ts"
```

---

## Task 4: Fix `as any` casts in goals.service.ts

**Files:**
- Modify: `backend/src/modules/goals/goals.service.ts`

The Prisma-generated enums are `GoalType` and `GoalStatus`.

- [ ] **Step 1: Add Prisma enum imports**

In `backend/src/modules/goals/goals.service.ts`, add a new import:
```ts
import { GoalType, GoalStatus } from '@prisma/client'
```

- [ ] **Step 2: Add Prisma import and replace all `as any` / `any` type casts**

There are 3 occurrences. Read the file to find exact lines, then:

Also add `Prisma` to the import so the `where` object can be typed:
```ts
import { Prisma, GoalType, GoalStatus } from '@prisma/client'
```

In `listGoals` (around line 53):
```ts
// Before:
const where: any = { userId }
if (query.type) where.type = query.type
if (query.status) where.status = query.status
// After:
const where: Prisma.GoalWhereInput = { userId }
if (query.type) where.type = query.type as GoalType
if (query.status) where.status = query.status as GoalStatus
```

In `createGoal` (around line 137):
```ts
// Before:
type: data.type as any,
// After:
type: data.type as GoalType,
```

In `updateGoal` (around line 186):
```ts
// Before:
...(data.status !== undefined && { status: data.status as any }),
// After:
...(data.status !== undefined && { status: data.status as GoalStatus }),
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit 2>&1 | head -20
```

Expected: 0 errors.

- [ ] **Step 4: Run the goals tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --testPathPattern=goals --watchAll=false 2>&1 | tail -10
```

Expected: All goals tests pass.

- [ ] **Step 5: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/goals/goals.service.ts && git commit -m "refactor: replace as any with Prisma enum types in goals.service.ts"
```

---

## Task 5: Validation middleware audit

**Files:**
- Read-only audit: `backend/src/modules/tasks/tasks.router.ts`, `backend/src/modules/goals/goals.router.ts`, `backend/src/modules/reminders/reminders.router.ts`

- [ ] **Step 1: Read all three routers**

Read each router file and for each POST/PATCH/PUT route, verify it has `validate(schema)` middleware. The expected state (already correct as of this writing):

**tasks.router.ts:**
- `POST /` → `validate(createTaskSchema)` ✓
- `PATCH /:id` → `validate(updateTaskSchema)` ✓
- `PATCH /:id/complete` → no body, no schema needed ✓

**goals.router.ts:**
- `POST /` → `validate(createGoalSchema)` ✓
- `PATCH /:id` → `validate(updateGoalSchema)` ✓
- `POST /:id/tasks` → `validate(linkTaskSchema)` ✓

**reminders.router.ts:**
- `POST /` → `validate(createReminderSchema)` ✓

- [ ] **Step 2: If any route is missing validation, add it**

If you find a POST/PATCH/PUT route without `validate(schema)`:
1. Locate the matching schema in the module's `*.schema.ts` file
2. Import it in the router
3. Add `validate(schema)` as middleware before the controller handler
4. Run tests to confirm no regressions: `npm test -- --watchAll=false`

- [ ] **Step 3: Commit audit result**

If changes were made:
```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/tasks/tasks.router.ts backend/src/modules/goals/goals.router.ts backend/src/modules/reminders/reminders.router.ts && git commit -m "refactor: add missing validation middleware to mutation routes"
```

If no changes were needed:
```bash
cd "/Users/gauravjain/ai-projects/planner app" && git commit --allow-empty -m "chore: validation middleware audit — all mutation routes already covered"
```

---

## Task 6: JSDoc on tasks.service.ts and goals.service.ts

**Files:**
- Modify: `backend/src/modules/tasks/tasks.service.ts`
- Modify: `backend/src/modules/goals/goals.service.ts`

- [ ] **Step 1: Add JSDoc to tasks.service.ts**

Read the file first, then add a JSDoc block before each exported function. Required functions:

```ts
/**
 * Retrieves a paginated list of tasks for a user, with optional filters.
 * @param userId - The authenticated user's ID
 * @param query - Filter options: status, priority, categoryId, date, search, page, limit
 * @returns Paginated result with tasks array, total count, current page, and limit
 */
export async function getTasks(...)

/**
 * Returns all tasks scheduled for today.
 * @param userId - The authenticated user's ID
 * @returns Same shape as getTasks with up to 100 tasks
 */
export async function getTodayTasks(...)

/**
 * Fetches a single task by ID, scoped to the user.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function getTaskById(...)

/**
 * Creates a new task for the user.
 * @param userId - The authenticated user's ID
 * @param data - Task fields: title (required), description, priority, categoryId, scheduledAt, dueDate
 * @returns The created task
 */
export async function createTask(...)

/**
 * Updates an existing task. Only provided fields are changed.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @param data - Partial task fields to update
 * @throws AppError 404 if not found
 * @returns The updated task
 */
export async function updateTask(...)

/**
 * Deletes a task permanently.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteTask(...)

/**
 * Marks a task as DONE and triggers streak update, goal completion check,
 * and habit log update if the task is a cron-generated habit task.
 * @param id - Task ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found, 400 if already completed
 * @returns Object with the updated task and whether a streak was updated
 */
export async function completeTask(...)
```

- [ ] **Step 2: Add JSDoc to goals.service.ts**

Functions to document:

```ts
/**
 * Calculates progress for a goal based on its linked tasks.
 * @param goalId - The goal ID
 * @returns Progress object with total task count, done count, and percentage (0–100)
 */
export async function getGoalProgress(...)

/**
 * Checks if a non-recurring goal is 100% complete and marks it COMPLETED if so.
 * Sends a GOAL_COMPLETED notification. No-op for recurring goals.
 * @param goalId - The goal ID
 * @param userId - The authenticated user's ID
 */
export async function checkAndCompleteGoal(...)

/**
 * Lists all goals for a user, with optional type and status filters.
 * @param userId - The authenticated user's ID
 * @param query - Filter options: type (DAILY|WEEKLY), status
 * @returns Array of goals ordered by creation date descending
 */
export async function listGoals(...)

/**
 * Returns the active DAILY goal for today, including progress.
 * Includes both recurring goals and one-time goals whose targetDate is today or later.
 * @param userId - The authenticated user's ID
 * @returns Object with goal (or null) and progress
 */
export async function getTodayGoal(...)

/**
 * Returns the active WEEKLY goal for this week, including progress.
 * @param userId - The authenticated user's ID
 * @returns Object with goal (or null) and progress
 */
export async function getThisWeekGoal(...)

/**
 * Fetches a single goal by ID with its progress and linked tasks.
 * @param id - Goal ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 * @returns Object with goal, progress, and tasks array
 */
export async function getGoalById(...)

/**
 * Creates a new goal. For recurring goals, immediately creates today's habit task
 * and an initial HabitLog (so the dashboard reflects it without waiting for cron).
 * @param userId - The authenticated user's ID
 * @param data - Goal fields: title, type, startDate, targetDate (optional for recurring), isRecurring, habitIcon
 * @returns The created goal
 */
export async function createGoal(...)

/**
 * Updates an existing goal's mutable fields.
 * @param id - Goal ID
 * @param userId - The authenticated user's ID
 * @param data - Partial fields: title, description, status, habitIcon
 * @throws AppError 404 if not found
 * @returns The updated goal
 */
export async function updateGoal(...)

/**
 * Deletes a goal and all its linked GoalTask records (via cascade).
 * @param id - Goal ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteGoal(...)

/**
 * Links an existing task to a goal.
 * @param goalId - Goal ID
 * @param taskId - Task ID to link
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if goal or task not found, 409 if already linked
 * @returns The created GoalTask record
 */
export async function linkTaskToGoal(...)

/**
 * Removes the link between a task and a goal.
 * @param goalId - Goal ID
 * @param taskId - Task ID to unlink
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if goal or link not found
 */
export async function unlinkTaskFromGoal(...)

/**
 * After a task is completed, checks all goals containing that task
 * and auto-completes any non-recurring goals that are 100% done.
 * @param taskId - The completed task's ID
 * @param userId - The authenticated user's ID
 */
export async function checkGoalsForTask(...)
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit 2>&1 | head -10
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/tasks/tasks.service.ts backend/src/modules/goals/goals.service.ts && git commit -m "docs: add JSDoc to tasks and goals service functions"
```

---

## Task 7: JSDoc on streaks.service.ts and habits.service.ts

**Files:**
- Modify: `backend/src/modules/streaks/streaks.service.ts`
- Modify: `backend/src/modules/habits/habits.service.ts`

- [ ] **Step 1: Add JSDoc to streaks.service.ts**

Read the file first. Then add JSDoc before each exported function:

```ts
/**
 * Pure function — calculates current streak length from a list of task-completion dates.
 * Dates must be start-of-day UTC. The streak must include today or yesterday to be "current".
 * @param dates - Array of completion dates (order does not matter)
 * @returns Current consecutive-day streak length, or 0 if broken or empty
 */
export function calculateStreakFromLogs(...)

/**
 * Records today as a task-completion day and updates the user's streak counter.
 * @param userId - The authenticated user's ID
 * @param completedAt - Date of task completion (typically new Date())
 * @returns true if the streak day was incremented (first completion today), false if already counted today
 */
export async function handleTaskCompletion(...)

/**
 * Returns the user's current streak record.
 * @param userId - The authenticated user's ID
 * @returns The Streak record
 * @throws AppError 404 if no streak exists for the user
 */
export async function getStreak(...)

/**
 * Consumes one streak freeze to protect the user's streak from breaking today.
 * Streak freezes are awarded at milestones.
 * @param userId - The authenticated user's ID
 * @throws AppError 400 if no freezes are available
 * @returns The updated Streak record
 */
export async function applyStreakFreeze(...)

/**
 * Nightly cron job — for users who did not complete a task yesterday:
 * if a streak freeze is available, consumes it and sends STREAK_AT_RISK notification;
 * otherwise resets currentStreak to 0 and sends STREAK_BROKEN notification.
 * Checks up to STREAK_HISTORY_DAYS recent completion logs per user.
 */
export async function processNightlyStreaks(...)

/**
 * Daily cron job — generates one habit task per active recurring goal.
 * WEEKLY goals only generate on Mondays (MONDAY constant).
 * Idempotent: skips if a task already exists for today.
 * Also upserts a HabitLog with missed=true (flipped to false when the task is completed).
 */
export async function generateHabitTasks(...)

/**
 * Cleanup cron job — deletes all past uncompleted (TODO) habit tasks with a scheduledAt before today.
 * Prevents stale tasks from accumulating in the dashboard.
 */
export async function cleanupOldHabitTasks(...)
```

- [ ] **Step 2: Add JSDoc to habits.service.ts**

```ts
/**
 * Calculates the current consecutive streak for a habit goal.
 * Uses MS_PER_DAY to compare log dates sequentially from today backwards.
 * Stops counting when a day is missed or a log is marked missed=true.
 * @param goalId - The recurring goal's ID
 * @returns Current habit streak length (0 if no logs or streak broken)
 */
export async function getHabitStreak(...)

/**
 * Returns today's habit tasks for the user, each enriched with the goal's icon and streak.
 * @param userId - The authenticated user's ID
 * @returns Array of today's habit tasks with goalId, habitIcon, and currentStreak
 */
export async function getTodayHabits(...)
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit 2>&1 | head -10
```

- [ ] **Step 4: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/streaks/streaks.service.ts backend/src/modules/habits/habits.service.ts && git commit -m "docs: add JSDoc to streaks and habits service functions"
```

---

## Task 8: JSDoc on analytics, notifications, and reminders services

**Files:**
- Modify: `backend/src/modules/analytics/analytics.service.ts`
- Modify: `backend/src/modules/notifications/notifications.service.ts`
- Modify: `backend/src/modules/reminders/reminders.service.ts`

- [ ] **Step 1: Read each file, then add JSDoc**

Read each file in full before editing. Add JSDoc before each exported function.

**analytics.service.ts** — 6 functions:
```ts
/**
 * Returns a high-level productivity summary for the user.
 * @param userId - The authenticated user's ID
 * @returns Object with totalTasks, completedTasks, currentStreak, longestStreak, activeGoals, totalTasksDone
 */
export async function getSummary(...)

/**
 * Calculates the task completion rate (percentage) for a date range.
 * Groups by day and returns a time-series array.
 * @param userId - The authenticated user's ID
 * @param startDate - Start of the date range (inclusive)
 * @param endDate - End of the date range (inclusive)
 * @returns Array of { date, total, completed, rate } objects
 */
export async function getCompletionRate(...)

/**
 * Returns streak history as a time series: one entry per day in the last N days,
 * indicating whether the user had any task activity.
 * @param userId - The authenticated user's ID
 * @param days - Number of days to look back
 * @returns Object with `data` array of { date, taskCount, hadActivity } objects
 */
export async function getStreakHistory(...)

/**
 * Returns completion stats for goals created in a date range.
 * @param userId - The authenticated user's ID
 * @param type - Optional goal type filter (DAILY | WEEKLY)
 * @param startDate - Start of the date range
 * @param endDate - End of the date range
 * @returns Object with `data` array containing period label, total goals, and completed count
 */
export async function getGoalCompletion(...)

/**
 * Returns task completion breakdown by category for a date range.
 * @param userId - The authenticated user's ID
 * @param startDate - Start of the date range
 * @param endDate - End of the date range
 * @returns Object with `data` array of { categoryId, categoryName, color, total, completed } objects
 */
export async function getProductivityByCategory(...)

/**
 * Returns habit analytics for a specific goal: current streak and daily log history.
 * @param userId - The authenticated user's ID
 * @param goalId - The habit goal to retrieve analytics for
 * @param from - Start of the date range
 * @param to - End of the date range
 * @returns Object with `currentStreak` (number) and `logs` array of { date, missed } entries
 */
export async function getHabitAnalytics(...)
```

**notifications.service.ts** — 5 functions:
```ts
/**
 * Creates a notification for the user.
 * @param userId - The recipient user's ID
 * @param type - Notification type (TASK_REMINDER | STREAK_AT_RISK | GOAL_COMPLETED | STREAK_BROKEN | SYSTEM)
 * @param title - Short notification title
 * @param body - Full notification body text
 * @param taskId - Optional task ID to associate with the notification
 * @returns The created Notification record
 */
export async function createNotification(...)

/**
 * Returns notifications for a user, newest first.
 * @param userId - The authenticated user's ID
 * @param filters - Optional filter object. Pass `{ read: false }` for unread only, `{ read: true }` for read only, or omit for all.
 * @returns Object with `notifications` array and `unreadCount`
 */
export async function getNotifications(...)

/**
 * Marks a single notification as read.
 * @param id - Notification ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 * @returns The updated Notification record
 */
export async function markNotificationAsRead(...)

/**
 * Marks all of the user's notifications as read.
 * @param userId - The authenticated user's ID
 */
export async function markAllNotificationsAsRead(...)

/**
 * Deletes a notification.
 * @param id - Notification ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteNotification(...)
```

**reminders.service.ts** — 4 functions:
```ts
/**
 * Returns reminders for a user, optionally filtered by task.
 * @param userId - The authenticated user's ID
 * @param taskId - Optional task ID to filter by
 * @returns Array of Reminder records
 */
export async function getReminders(...)

/**
 * Creates a reminder for a task at a specific time.
 * @param userId - The authenticated user's ID
 * @param taskId - The task to remind about
 * @param remindAt - Date/time for the reminder
 * @throws AppError 404 if task not found
 * @throws AppError 400 if remindAt is in the past
 * @returns The created Reminder record
 */
export async function createReminder(...)

/**
 * Deletes a reminder.
 * @param id - Reminder ID
 * @param userId - The authenticated user's ID
 * @throws AppError 404 if not found
 */
export async function deleteReminder(...)

/**
 * Cron job — finds all unsent reminders due at or before now, sends a reminder email, then
 * marks each reminder as sent (sent=true, sentAt=now) and creates a TASK_REMINDER notification.
 */
export async function processDueReminders(...)
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit 2>&1 | head -10
```

- [ ] **Step 3: Run all tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --watchAll=false 2>&1 | tail -10
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/analytics/analytics.service.ts backend/src/modules/notifications/notifications.service.ts backend/src/modules/reminders/reminders.service.ts && git commit -m "docs: add JSDoc to analytics, notifications, and reminders services"
```

---

## Task 9: Write backend/README.md

**Files:**
- Create: `backend/README.md`

- [ ] **Step 1: Create the README**

Create `backend/README.md` with this content (customize port/URL to match actual config):

```markdown
# Planner App — Backend

Express.js REST API with Prisma ORM, deployed on Vercel as a serverless function.

**Production URL:** `https://plannerxapp-api.vercel.app`

---

## Prerequisites

- Node.js 18+
- A Supabase project (PostgreSQL)

---

## Environment Variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | Supabase transaction pooler URL (port 6543) — used at runtime |
| `DIRECT_URL` | Supabase session pooler or direct URL — used for migrations |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens |
| `FRONTEND_URL` | Comma-separated list of allowed CORS origins |
| `NODE_ENV` | Set to `production` on Vercel |
| `CRON_SECRET` | Secret for authenticating Vercel Cron requests (auto-set by Vercel) |

Copy `.env.example` to `.env` and fill in values for local development.

---

## Local Development

```bash
npm install
npm run dev        # starts on port 4000
```

Visit `http://localhost:4000/health` to verify the server is running.

For database exploration:
```bash
npx prisma studio  # opens Prisma Studio at http://localhost:5555
```

---

## Database

Migrations are managed with Prisma.

```bash
# Create and apply a new migration (development)
npx prisma migrate dev --name <migration-name>

# Apply pending migrations (production / CI)
npx prisma migrate deploy

# Reset database (WARNING: destroys all data)
npx prisma migrate reset
```

Schema: `prisma/schema.prisma`

---

## Testing

Tests use Jest + Supertest against a real test database (configured via `DATABASE_URL`).

```bash
npm test                          # run all tests once
npm test -- --watchAll            # watch mode
npm test -- --testPathPattern=goals  # run a specific module
```

Test helpers are in `tests/helpers/`:
- `testServer.ts` — configured Supertest instance + auth helpers
- `testDb.ts` — `resetDb()` and `disconnectTestDb()`

---

## API Endpoints

| Module | Base Path | Key Endpoints |
|---|---|---|
| Auth | `/api/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout` |
| Tasks | `/api/tasks` | CRUD + `GET /today`, `PATCH /:id/complete` |
| Goals | `/api/goals` | CRUD + `GET /today`, `GET /this-week`, task linking |
| Habits | `/api/habits` | `GET /today` (today's habit tasks) |
| Streaks | `/api/streaks` | `GET /` (current streak), `POST /freeze` |
| Analytics | `/api/analytics` | Summary, completion rate, streak history, categories |
| Reminders | `/api/reminders` | CRUD |
| Notifications | `/api/notifications` | List, mark read, delete |
| Cron | `/api/cron` | Internal endpoints called by Vercel Cron |
```

- [ ] **Step 2: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/README.md && git commit -m "docs: add backend README with setup, migrations, testing, and endpoints"
```

---

## Task 10: Write frontend/README.md

**Files:**
- Create: `frontend/README.md`

- [ ] **Step 1: Create the README**

Create `frontend/README.md`:

```markdown
# Planner App — Frontend

Next.js 16 App Router frontend, deployed on Vercel.

**Production URL:** `https://getplanner.vercel.app`

---

## Prerequisites

- Node.js 18+

---

## Environment Variables

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend API base URL (e.g. `https://plannerxapp-api.vercel.app`) |

Copy `.env.local.example` to `.env.local` and set `NEXT_PUBLIC_API_URL`.

> Note: `NEXT_PUBLIC_*` variables are baked into the build. Changing them requires a redeploy.

---

## Local Development

```bash
npm install
npm run dev    # starts on http://localhost:3000
```

---

## Testing

Tests use Jest + React Testing Library.

```bash
npm test                              # run all tests once
npm test -- --watchAll               # watch mode
npm test -- --testPathPattern=BottomNav  # run a specific component test
```

---

## Folder Structure

```
src/
  app/              # Next.js App Router — pages and layouts
    (app)/          # Authenticated app layout (Sidebar + TopNav + BottomNav)
    manifest.ts     # PWA web manifest
  components/       # Reusable UI components, grouped by feature
    layout/         # Sidebar, TopNav, BottomNav
    dashboard/      # DashboardGrid, stat cards
    tasks/          # TaskList, TaskForm, TaskCard
    goals/          # GoalsPage, GoalCard
    habits/         # HabitCard, HabitList
    auth/           # AuthGuard, LoginForm
  hooks/            # Custom React hooks (useAuth, useTaskFilters, etc.)
  store/            # Zustand stores (authStore)
  lib/              # Shared utilities
    api.ts          # Axios instance with auth interceptors + token refresh
    utils.ts        # cn() Tailwind class merger
  types/            # TypeScript type definitions
```

---

## Key Patterns

**Auth:** Managed by Zustand (`store/authStore.ts`) with `persist` middleware. Access and refresh tokens stored in localStorage. The API client (`lib/api.ts`) automatically refreshes the access token on 401 responses.

**Data fetching:** TanStack Query (`@tanstack/react-query`) for all server state. Query keys follow the pattern `['resource', filters]`. Mutations use `useMutation` with `queryClient.invalidateQueries` on success.

**Styling:** Tailwind CSS with a dark theme (`#0a0f1e` background, `#6366f1` indigo accent). The `cn()` utility merges class names. Responsive breakpoint: `md:` = 768px (sidebar visible, bottom nav hidden).

**PWA:** Configured via `@ducanh2912/next-pwa`. Service worker is disabled in development. App manifest at `/manifest.webmanifest`.
```

- [ ] **Step 2: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add frontend/README.md && git commit -m "docs: add frontend README with setup, folder structure, and key patterns"
```

---

## Final Verification

After all 10 tasks are complete:

- [ ] Run full backend test suite:
  ```bash
  cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --watchAll=false 2>&1 | tail -10
  ```
  Expected: All tests pass, same count as before.

- [ ] Verify backend TypeScript:
  ```bash
  cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
  ```

- [ ] Verify frontend TypeScript:
  ```bash
  cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
  ```

- [ ] Push to origin:
  ```bash
  cd "/Users/gauravjain/ai-projects/planner app" && git push origin main
  ```
