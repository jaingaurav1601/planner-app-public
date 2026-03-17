# Code Cleanup + Docs Design Spec

## Goal

Improve code quality and developer documentation in the Planner App without architectural refactoring or feature changes.

## Approach

Two parallel tracks: (1) targeted code quality fixes in the backend that eliminate `as any` casts, inconsistent logging, magic constants, and validation gaps; (2) documentation additions — JSDoc on all service functions and a README per package. No new features, no structural refactoring.

## Scope

Backend (`backend/src/`) and frontend (`frontend/`) documentation only. No frontend code changes.

---

## Track 1: Code Quality Fixes

### 1.1 Replace `as any` with Prisma Enum Types

**Files:** `backend/src/modules/tasks/tasks.service.ts`, `backend/src/modules/goals/goals.service.ts`, `backend/src/config/env.ts`

**Problem:** 8 instances of `as any` cast enum values before passing to Prisma queries. This bypasses TypeScript safety — invalid enum values reach the database silently.

**Fix:** Import Prisma-generated enum types (`TaskStatus`, `TaskPriority`, `GoalType`, `GoalStatus`) from `@prisma/client` and use them directly in filter objects and update data. Where the input comes from a Zod-validated request body (already a string), cast to the Prisma enum type explicitly (e.g., `data.status as TaskStatus`) rather than `as any`.

For `config/env.ts`: tighten the two `as any` casts by using proper string literal types.

### 1.2 Extract Magic Constants

**File to create:** `backend/src/constants/time.ts`

```ts
export const MS_PER_DAY = 86_400_000
export const STREAK_HISTORY_DAYS = 400 // ~13 months of daily logs
export const WEEKLY_HABIT_START_DAY = 1 // Monday (0 = Sunday in JS Date)
```

Replace inline occurrences in:
- `backend/src/modules/habits/habits.service.ts` — `86400000`
- `backend/src/modules/streaks/streaks.service.ts` — `take: 400`
- `backend/src/modules/habits/cron.router.ts` — `getDay() === 1`

### 1.3 Logger Utility

**File to create:** `backend/src/utils/logger.ts`

```ts
export const logger = {
  info: (context: string, message: string, data?: unknown) =>
    console.log(`[${context}] ${message}`, ...(data !== undefined ? [data] : [])),
  error: (context: string, message: string, err?: unknown) =>
    console.error(`[${context}] ${message}`, err instanceof Error ? err.message : err),
}
```

Replace all `console.log` / `console.error` calls in:
- `backend/src/modules/email/email.service.ts`
- `backend/src/modules/habits/cron.router.ts`
- `backend/src/middleware/error.middleware.ts`
- `backend/src/index.ts`

### 1.4 Validation Middleware Audit

**Files:** `backend/src/modules/tasks/tasks.router.ts`, `backend/src/modules/goals/goals.router.ts`, `backend/src/modules/reminders/reminders.router.ts`

Audit every POST / PATCH / PUT route. For any route that mutates data but does not use `validate(schema)` middleware, add the appropriate schema. Schemas already exist in `*.schema.ts` files — this is a wiring task only (no new schemas needed).

---

## Track 2: Documentation

### 2.1 JSDoc on Service Functions

Add JSDoc to every exported function in these files:

- `backend/src/modules/habits/habits.service.ts`
- `backend/src/modules/analytics/analytics.service.ts`
- `backend/src/modules/goals/goals.service.ts`
- `backend/src/modules/tasks/tasks.service.ts`
- `backend/src/modules/streaks/streaks.service.ts`
- `backend/src/modules/notifications/notifications.service.ts`
- `backend/src/modules/reminders/reminders.service.ts`

Format:
```ts
/**
 * One-line description of what the function does.
 * @param paramName - Description of the parameter
 * @returns Description of return value
 */
```

Rules:
- Every exported function gets a JSDoc block
- Include `@param` for each argument, `@returns` for non-void functions
- Add inline comments only where logic is non-obvious (e.g., why `take: 400`, what `MS_PER_DAY` calculation represents)
- Do not add comments to obvious one-liners

### 2.2 `backend/README.md`

Sections:
1. **Overview** — What the backend does (Express + Prisma + Supabase)
2. **Prerequisites** — Node 18+, PostgreSQL via Supabase
3. **Environment Variables** — Table of all vars with descriptions (reference `CLAUDE.md` for full table)
4. **Local Development** — `npm run dev` (port 4000), `npx prisma studio`
5. **Database** — Running migrations (`npx prisma migrate dev`), resetting
6. **Testing** — `npm test`, test helpers in `tests/helpers/`
7. **API Endpoints** — Brief grouped list by module (Auth, Tasks, Goals, Habits, Streaks, Analytics, Reminders, Notifications)

### 2.3 `frontend/README.md`

Sections:
1. **Overview** — Next.js 16 App Router frontend
2. **Prerequisites** — Node 18+
3. **Environment Variables** — `NEXT_PUBLIC_API_URL`
4. **Local Development** — `npm run dev` (port 3000)
5. **Testing** — `npm test`
6. **Folder Structure** — Brief explanation of `app/`, `components/`, `hooks/`, `stores/`, `lib/`
7. **Key Patterns** — Auth store (Zustand), API client (`lib/api.ts`), TanStack Query for data fetching

---

## Out of Scope

- Architectural refactors (CompleteTaskOrchestrator, shared enum extraction, response wrapper utility)
- Frontend code changes
- New features
- Changes to `CLAUDE.md`

---

## Testing

- `cd backend && npm test` must pass with 0 regressions after all changes
- TypeScript must compile with 0 errors: `npx tsc --noEmit` in both `backend/` and `frontend/`
- No behavior changes — this is cleanup only
