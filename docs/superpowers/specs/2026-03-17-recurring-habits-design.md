# Recurring Habits — Design Spec
**Date:** 2026-03-17
**Status:** Approved
**Scope:** Extend existing Daily Goals to support recurring habit tracking with auto-generated tasks, per-habit streaks, and missed-day logging.

---

## 1. Overview

Users can mark any Daily or Weekly Goal as "recurring." Each recurring goal auto-generates a linked Task every day (daily) or every Monday (weekly) via the nightly cron job. Completing the task marks the habit done for that day. Missed tasks disappear at midnight but are logged to `HabitLog` for analytics. A per-habit streak is tracked independently from the global task streak. Recurring goals never auto-complete — they stay `ACTIVE` indefinitely.

---

## 2. Schema Changes

### 2a. Goal model — three new fields
```prisma
model Goal {
  // ... existing fields ...
  isRecurring   Boolean    @default(false)
  habitIcon     String?    // emoji string from picker, e.g. "🏋️"
  targetDate    DateTime?  // made optional; recurring goals set this to null
  habitLogs     HabitLog[]
}
```
> `targetDate` becomes nullable. Existing non-recurring goals continue to require it (enforced at the application layer in `goals.schema.ts`).

### 2b. Task model — one new field
```prisma
model Task {
  // ... existing fields ...
  isHabitTask   Boolean  @default(false)  // true = auto-created by cron for a recurring goal
}
```
This marker allows Phase 3 cleanup to safely identify cron-generated habit tasks without scanning `GoalTask` joins.

### 2c. New HabitLog model
```prisma
model HabitLog {
  id        String   @id @default(cuid())
  goalId    String
  goal      Goal     @relation(fields: [goalId], references: [id], onDelete: Cascade)
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  date      DateTime // UTC midnight of the habit day
  missed    Boolean  @default(true) // true = not yet done / missed; false = completed
  createdAt DateTime @default(now())

  @@unique([goalId, date])  // also serves as the query index for (goalId, date)
  @@index([userId, date])
}
```
> `@@unique([goalId, date])` implicitly creates the index for goalId+date lookups. No separate `@@index([goalId, date])` is needed.

---

## 3. Backend Changes

### 3a. Goals module
- **`goals.schema.ts`**:
  - Add `isRecurring: z.boolean().optional()` and `habitIcon: z.string().optional()` to create/update schemas.
  - `targetDate` becomes optional (`z.string().datetime().optional()`).
  - Add validation: if `isRecurring = false`, `targetDate` is required.
  - Add validation: a user may not create two active recurring goals of the same `type` (DAILY/WEEKLY). Enforce in `goals.service.ts` with a `findFirst` check before create.
  - `habitIcon` must come from the frontend emoji picker — no free-text input. The Zod schema allows any string but the UI constrains the source.
- **`goals.service.ts`**: Pass `isRecurring`, `habitIcon`, and nullable `targetDate` through to Prisma.
- **`goals.router.ts`**: No route changes needed.

### 3b. Goals service — guard recurring goals from auto-completion
In `checkAndCompleteGoal()` (called from `checkGoalsForTask()`), add an early return:
```ts
if (goal.isRecurring) return; // recurring goals never auto-complete
```
This prevents the existing "100% tasks done → COMPLETED" logic from flipping a recurring goal to `COMPLETED` the moment each day's task is checked off.

### 3c. Goals service — `getTodayGoal` and `getThisWeekGoal`
Since users are limited to one active recurring DAILY goal and one active recurring WEEKLY goal (enforced in 3a), `findFirst` remains safe. Update both queries to include recurring goals regardless of `targetDate`:
```ts
// Before: targetDate: { gte: startOfDay(today) }
// After:
where: {
  userId,
  status: 'ACTIVE',
  OR: [
    { isRecurring: true },
    { targetDate: { gte: startOfDay(today) } }
  ]
}
```

### 3d. Cron job — extend `/api/cron/update-streaks`
Add two new phases to the nightly cron (runs at `00:05 UTC` = already the next calendar day).

**Phase 1 (existing):** Global streak update, freeze logic, streak notifications.

**Phase 2 (new — Habit Task Generation):**
1. Query all `Goal` records where `isRecurring = true`, `status = ACTIVE`.
2. For each goal:
   - `daily` goals: run every night.
   - `weekly` goals: only run when `new Date().getDay() === 1` (Monday UTC) — the cron fires at 00:05 UTC which is already Monday.
   - Determine `todayMidnight` = start of today in UTC.
   - Idempotency check: if a `Task` already exists where `isHabitTask = true` and `scheduledAt = todayMidnight` and linked to this goal via `GoalTask`, skip.
   - Create `Task`: `{ title: goal.title, scheduledAt: todayMidnight, userId: goal.userId, status: TODO, isHabitTask: true }`.
   - Create `GoalTask` linking the task to the goal.
   - Upsert `HabitLog`: `{ goalId, userId, date: todayMidnight, missed: true }` using `prisma.habitLog.upsert({ where: { goalId_date: { goalId, date } }, update: {}, create: { ... } })` — idempotent on cron retries.

**Phase 3 (new — Missed Day Cleanup):**
1. Find all `Task` records where `isHabitTask = true`, `status = TODO`, `scheduledAt < startOfToday`.
2. Delete them. (`IN_PROGRESS` tasks are NOT deleted — user has started work on them. They remain in the task list.)
3. Their corresponding `HabitLog` entries retain `missed: true` — no further action needed.

### 3e. Task completion — flip HabitLog
In `tasks.service.ts` → `completeTask()` (the actual function name), after marking the task `DONE`:
```ts
// If this is a habit task, flip its HabitLog to not-missed
if (task.isHabitTask) {
  const todayMidnight = startOfDay(new Date());
  const goalTask = await prisma.goalTask.findFirst({ where: { taskId: task.id } });
  if (goalTask) {
    await prisma.habitLog.upsert({
      where: { goalId_date: { goalId: goalTask.goalId, date: todayMidnight } },
      update: { missed: false },
      create: { goalId: goalTask.goalId, userId: task.userId, date: todayMidnight, missed: false }
    });
  }
}
```
> `upsert` handles the edge case where no `HabitLog` exists for today (e.g. task was manually created, not by cron).

### 3f. New `habits` module
Create a new module at `backend/src/modules/habits/`:
- `habits.router.ts` — defines the routes below; mounted at `/api/habits` in `app.ts`
- `habits.service.ts` — contains `getTodayHabits()` and `getHabitStreak()`
- `habits.controller.ts` — request handlers

**`GET /api/habits/today`** — returns today's habit tasks enriched with goal metadata:
```ts
// Response shape:
[{
  taskId: string,
  title: string,
  status: TaskStatus,
  habitIcon: string | null,
  goalId: string,
  habitStreak: number,  // from getHabitStreak()
  isCompleted: boolean
}]
```
Implementation in `habits.service.ts → getTodayHabits(userId)`: fetch tasks where `isHabitTask = true` AND `scheduledAt = todayMidnight` AND `userId`, join via `GoalTask → Goal` to get `habitIcon`, call `getHabitStreak(goalId)` for each.

**`GET /api/analytics/habits?goalId=<id>&from=<date>&to=<date>`** — returns heatmap data + current streak. Add to `analytics.router.ts` and `analytics.service.ts`. Response:
```ts
{
  currentStreak: number,  // from habits.service.getHabitStreak()
  logs: [{ date: string, missed: boolean }]
}
```
`currentStreak` is computed by calling `getHabitStreak(goalId)` from `habits.service.ts` (imported into `analytics.service.ts` — no circular dependency since `habits.service` only imports Prisma).

### 3g. Habit streak calculation
Add `getHabitStreak(goalId: string): Promise<number>` to `habits.service.ts`:
- Query `HabitLog` for the goal, ordered by `date DESC`.
- Count consecutive entries from today backwards where `missed = false`.
- Stop counting on the first `missed = true` or gap in dates.
- Return the count.

---

## 4. Frontend Changes

### 4a. GoalForm — recurring toggle
- Add toggle: **"Repeat daily"** (DAILY goals) or **"Repeat weekly"** (WEEKLY goals).
- When `isRecurring = true`: show emoji picker (grid: 🏋️ 🧘 📖 💧 🏃 🍎 💊 ✍️ 🎯 🎸 🛏️ 🌅).
- When `isRecurring = true`: `targetDate` field is hidden (set to `null` on submit).
- When `isRecurring = false`: `targetDate` remains required.

### 4b. Goals page — recurring indicator
- Recurring goal cards: `🔁 DAILY` / `🔁 WEEKLY` badge top-right.
- Show per-habit streak from `GET /api/analytics/habits?goalId=X` response (`currentStreak`).
- Show today's status: "✓ Complete" or "⏳ Pending".
- Use `SpotlightCard` from React Bits for recurring goal cards.
- When `habitStreak >= 3`, wrap card border with `StarBorder`.

### 4c. Dashboard — "Today's Habits" section
- New section between stats and "Today's Tasks", populated by `GET /api/habits/today`.
- Rendered with `AnimatedList` from React Bits (staggered entrance animation).
- Each item: checkbox, `habitIcon` + task title, per-habit streak, completion status.
- Tapping checkbox calls `PATCH /api/tasks/:id/complete`.
  - **Optimistic update**: immediately mark item as complete in UI.
  - **On API error**: revert the optimistic update and show an error toast via the existing `sonner` toast provider.
- Progress bar: X/total completed today.

### 4d. Dashboard stat cards — UI upgrade
- Wrap stat cards with `GlareHover` from React Bits.
- Streak number uses `CountUp` animation on mount.

### 4e. Page headings — React Bits typography
- Dashboard, Tasks, Goals, Analytics `<h1>` elements use `ShinyText` or `BlurText`.

### 4f. Habit history on goal detail
- Add "Habit History" tab to recurring goal detail view.
- Render GitHub-style contribution heatmap from `GET /api/analytics/habits` `logs` array.
- Green = `missed: false`, red = `missed: true`, grey = no log entry.

### 4g. Page transitions
- Wrap page content in `FadeContent` for smooth entry animations.

---

## 5. Data Flow

```
Cron fires (00:05 UTC = Monday for weekly check)
  → Phase 1: global streak update (existing)
  → Phase 2: for each active recurring goal
      → idempotency check (skip if task already exists today)
      → create Task (isHabitTask=true, scheduledAt=todayMidnight)
      → create GoalTask link
      → upsert HabitLog (missed=true)
  → Phase 3: delete isHabitTask=true + status=TODO + scheduledAt < today
             (IN_PROGRESS tasks are NOT deleted)

User opens Dashboard
  → GET /api/habits/today returns today's habit tasks + goal metadata + streak

User checks off a habit
  → PATCH /api/tasks/:id/complete (optimistic UI update)
      → task.status = DONE
      → upsert HabitLog.missed = false  (NEW)
      → existing streak + goal completion logic, SKIPPING checkAndCompleteGoal for recurring goals

On API error after optimistic update
  → revert UI state + show error toast

Analytics / goal detail
  → GET /api/analytics/habits?goalId=X returns { currentStreak, logs[] }
  → heatmap renders from logs
```

---

## 6. Error Handling

- **Cron idempotency**: Task existence check + `HabitLog` upsert both make Phase 2 safe to retry.
- **`checkAndCompleteGoal` guard**: recurring goals skip auto-completion entirely.
- **`IN_PROGRESS` habit tasks**: Phase 3 never deletes them; they stay in the task list until the user acts.
- **Missing HabitLog on task complete**: `upsert` in `markTaskComplete` creates it if not found.
- **Goal deleted mid-day**: `HabitLog` and `GoalTask` cascade-delete with the goal. `isHabitTask` tasks remain in the task list (orphaned but user-visible).
- **Timezone**: All dates stored as UTC midnight. Frontend displays in user's `timezone` field.
- **Optimistic UI rollback**: any API error from `PATCH /api/tasks/:id/complete` reverts the habit checkbox state and surfaces a toast.

---

## 7. Testing

### Backend
- Cron Phase 2: N active recurring goals → exactly N tasks (isHabitTask=true) and N HabitLog entries created.
- Cron idempotency: Phase 2 run twice on same day creates no duplicates.
- Cron Phase 3: only deletes `isHabitTask=true, status=TODO` tasks; leaves `IN_PROGRESS` untouched.
- `markTaskComplete()`: upserts `HabitLog.missed = false` when `isHabitTask = true`.
- `checkAndCompleteGoal()`: returns early for `isRecurring = true` goals.
- `getHabitStreak()`: returns correct consecutive count; resets on first missed day.
- Analytics endpoint: returns correct `currentStreak` and `logs` array.
- Weekly cron gate: Phase 2 only creates weekly habit tasks when `getDay() === 1`.

### Frontend
- `GoalForm`: recurring toggle shows/hides emoji picker and hides `targetDate` field.
- Dashboard "Today's Habits": shows only today's isHabitTask tasks; checkbox completes optimistically.
- Optimistic rollback: simulated API failure reverts checkbox and shows toast.
- Heatmap: renders green/red/grey correctly from logs data.

---

## 8. Out of Scope (this iteration)

- Email notifications for missed habits.
- Habit "pause" / temporary suspension.
- Custom recurrence schedules (e.g. Mon/Wed/Fri).
- Team/shared habits (deferred to collaboration phase).
- Push notifications.
- Weekly goal targetDate migration for existing data.
