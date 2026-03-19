# Gym Gamification Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add XP points, RPG levels, and achievements across two independent tracks (FITNESS and PRODUCTIVITY), surfaced on a new `/profile` page and a compact Dashboard widget.

**Architecture:** Backend-first — new `gamification` module with service/router/controller/tests, hooked into existing task completion, streak updates, and goal completion. Database schema adds 4 new Prisma models + `GoalTrack` enum + `track` field on `Goal`. Frontend adds types, a service, hooks, 6 new components, a profile page, and a dashboard widget.

**Tech Stack:** Prisma (new models + migration), Express (new router), React Query (new hooks), shadcn/ui Card/Badge, lucide-react (Trophy icon), sonner (toast notifications)

**Spec:** `docs/superpowers/specs/2026-03-19-gym-gamification-design.md`

---

## File Structure

### Backend — new files
| File | Action | Responsibility |
|---|---|---|
| `backend/prisma/schema.prisma` | Modify | Add `XPTrack`, `XPReason`, `GoalTrack` enums; `XPLog`, `UserLevel`, `Achievement`, `UserAchievement` models; `track` field on `Goal`; relations on `User` |
| `backend/prisma/seed.ts` | Modify | Upsert all 18 `Achievement` rows |
| `backend/src/modules/gamification/gamification.service.ts` | Create | `awardXP`, `checkAchievements`, `getProfile`, `getWeeklyComparison` |
| `backend/src/modules/gamification/gamification.controller.ts` | Create | Thin HTTP handlers |
| `backend/src/modules/gamification/gamification.router.ts` | Create | `GET /api/gamification/profile`, `GET /api/gamification/xp-history`, `GET /api/gamification/weekly-comparison` |
| `backend/src/modules/gamification/gamification.test.ts` | Create | Integration tests |

### Backend — modified files
| File | Change |
|---|---|
| `backend/src/app.ts` | Register gamification router |
| `backend/src/modules/tasks/tasks.service.ts` | Call `awardXP` inside `completeTask`; return `xpResult` |
| `backend/src/modules/streaks/streaks.service.ts` | Call `awardXP` x2 when `newStreak` hits 7 or 30 |
| `backend/src/modules/goals/goals.service.ts` | Call `awardXP` in `checkAndCompleteGoal` for non-recurring goals |
| `backend/src/modules/goals/goals.schema.ts` | Add `track` field to `createGoalSchema` and `updateGoalSchema` |
| `backend/src/modules/cron/cron.router.ts` | Add `POST /api/cron/check-perfect-days` |
| `backend/vercel.json` | Add perfect-day cron schedule |

### Frontend — new files
| File | Responsibility |
|---|---|
| `frontend/src/types/gamification.types.ts` | TypeScript interfaces for all gamification data |
| `frontend/src/services/gamification.service.ts` | API calls to `/api/gamification/*` |
| `frontend/src/hooks/useGamification.ts` | `useProfile()`, `useXPHistory()` hooks |
| `frontend/src/components/gamification/LevelBadge.tsx` | Small inline class emoji + "Level N" badge |
| `frontend/src/components/gamification/XPTrackCard.tsx` | Reusable track card with progress bar |
| `frontend/src/components/gamification/WeeklyComparison.tsx` | This week vs last week grid |
| `frontend/src/components/gamification/AchievementGrid.tsx` | 6-column earned/locked badge grid |
| `frontend/src/components/gamification/ProfileHero.tsx` | Avatar, class badge, name, level, total XP |
| `frontend/src/components/gamification/GamificationWidget.tsx` | Compact dashboard widget |
| `frontend/src/app/(app)/profile/page.tsx` | Full profile page |

### Frontend — modified files
| File | Change |
|---|---|
| `frontend/src/types/goal.types.ts` | Add `track?: 'FITNESS' \| 'PRODUCTIVITY'` to `Goal` |
| `frontend/src/services/goals.service.ts` | Pass `track` in `createGoal` |
| `frontend/src/components/goals/GoalForm.tsx` | Add "Fitness goal" toggle (only when `isRecurring`) |
| `frontend/src/components/dashboard/DashboardGrid.tsx` | Insert `GamificationWidget` between StreakWidget section and Habits section |
| `frontend/src/components/layout/Sidebar.tsx` | Add Profile nav item with Trophy icon |
| `frontend/src/components/layout/BottomNav.tsx` | Add Profile nav item with Trophy icon |

---

## Task 1: Prisma schema — add gamification models

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add enums and new models**

In `backend/prisma/schema.prisma`, add after the existing enums (after `DoseStatus`):

```prisma
enum XPTrack {
  FITNESS
  PRODUCTIVITY
}

enum XPReason {
  HABIT_COMPLETE
  STREAK_MILESTONE
  PERFECT_DAY
  WEEKLY_GOAL
}

enum GoalTrack {
  FITNESS
  PRODUCTIVITY
}
```

Add after `DoseLog` model:

```prisma
model XPLog {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  track     XPTrack
  amount    Int
  reason    XPReason
  metadata  Json?
  createdAt DateTime @default(now())

  @@index([userId, track, createdAt])
}

model UserLevel {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  track     XPTrack
  totalXP   Int      @default(0)
  level     Int      @default(1)
  updatedAt DateTime @updatedAt

  @@unique([userId, track])
}

model Achievement {
  id          String  @id @default(cuid())
  key         String  @unique
  name        String
  description String
  icon        String
  track       String  @default("ANY")

  userAchievements UserAchievement[]
}

model UserAchievement {
  id             String      @id @default(cuid())
  userId         String
  user           User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  achievementKey String
  achievement    Achievement @relation(fields: [achievementKey], references: [key])
  earnedAt       DateTime    @default(now())

  @@unique([userId, achievementKey])
  @@index([userId])
}
```

- [ ] **Step 2: Add `track` field to `Goal` model**

In the `Goal` model, add after `habitLogs HabitLog[]`:

```prisma
  track GoalTrack @default(PRODUCTIVITY)
```

- [ ] **Step 3: Add relations to `User` model**

In the `User` model, add after `doseLogs DoseLog[]`:

```prisma
  xpLogs           XPLog[]
  userLevels       UserLevel[]
  userAchievements UserAchievement[]
```

- [ ] **Step 4: Run migration**

```bash
cd backend && npx prisma migrate dev --name add_gamification
```

Expected: migration file created, `prisma generate` runs automatically.

- [ ] **Step 5: Verify types compile**

```bash
cd backend && npx tsc --noEmit
```

Expected: PASS with 0 errors

- [ ] **Step 6: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(gamification): add XPLog, UserLevel, Achievement, UserAchievement models"
```

---

## Task 2: Seed 18 achievements

**Files:**
- Modify: `backend/prisma/seed.ts`

- [ ] **Step 1: Replace seed.ts content**

Replace the entire `backend/prisma/seed.ts` with:

```ts
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const ACHIEVEMENTS = [
  // Fitness (6)
  { key: 'first_blood', name: 'First Blood', description: 'Complete your first fitness habit', icon: '⚔️', track: 'FITNESS' },
  { key: 'iron_will', name: 'Iron Will', description: 'Complete 30 fitness sessions', icon: '💪', track: 'FITNESS' },
  { key: 'never_skip_monday', name: 'Never Skip Monday', description: 'Complete a fitness habit every Monday for 4 consecutive weeks', icon: '📅', track: 'FITNESS' },
  { key: 'century_lifts', name: 'Century Lifts', description: 'Complete 100 fitness sessions', icon: '🏋️', track: 'FITNESS' },
  { key: 'month_of_steel', name: 'Month of Steel', description: 'Complete a fitness habit for 30 consecutive days', icon: '🦾', track: 'FITNESS' },
  { key: 'fitness_god', name: 'Godlike', description: 'Reach Fitness level 8', icon: '👑', track: 'FITNESS' },
  // Productivity (6)
  { key: 'getting_started', name: 'Getting Started', description: 'Complete your first task', icon: '🚀', track: 'PRODUCTIVITY' },
  { key: 'century_club', name: 'Century Club', description: 'Complete 100 tasks', icon: '💯', track: 'PRODUCTIVITY' },
  { key: 'perfect_week', name: 'Perfect Week', description: 'Complete all tasks for 7 consecutive days', icon: '⭐', track: 'PRODUCTIVITY' },
  { key: 'weekly_crusher', name: 'Weekly Crusher', description: 'Complete 5 weekly goals', icon: '🎯', track: 'PRODUCTIVITY' },
  { key: 'unstoppable', name: 'Unstoppable', description: 'Maintain a 50-day streak', icon: '⚡', track: 'PRODUCTIVITY' },
  { key: 'productivity_god', name: 'Productivity God', description: 'Reach Productivity level 8', icon: '🧠', track: 'PRODUCTIVITY' },
  // Any track (6)
  { key: 'week_warrior', name: 'Week Warrior', description: 'Maintain a 7-day streak', icon: '🔥', track: 'ANY' },
  { key: 'month_strong', name: 'Month Strong', description: 'Maintain a 30-day streak', icon: '🏆', track: 'ANY' },
  { key: 'rise_knight', name: 'Rise of the Knight', description: 'Reach level 3 on any XP track', icon: '🛡️', track: 'ANY' },
  { key: 'rise_champion', name: 'Rise of the Champion', description: 'Reach level 5 on any XP track', icon: '⚔️', track: 'ANY' },
  { key: 'titan_rises', name: 'Titan Rises', description: 'Reach level 7 on any XP track', icon: '🌟', track: 'ANY' },
  { key: 'the_one', name: 'The One', description: 'Reach level 8 on both XP tracks', icon: '🔱', track: 'ANY' },
]

async function main() {
  console.log('Seeding database...')

  const passwordHash = await bcrypt.hash('demo1234', 10)

  const user = await prisma.user.upsert({
    where: { email: 'demo@planner.app' },
    update: {},
    create: {
      name: 'Demo User',
      email: 'demo@planner.app',
      passwordHash,
      streak: { create: {} },
    },
  })

  console.log('Created user:', user.email)

  const category = await prisma.category.upsert({
    where: { name_userId: { name: 'Work', userId: user.id } },
    update: {},
    create: { name: 'Work', color: '#6366f1', userId: user.id },
  })

  console.log('Created category:', category.name)

  // Seed achievements
  for (const achievement of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { key: achievement.key },
      update: achievement,
      create: achievement,
    })
  }
  console.log(`Seeded ${ACHIEVEMENTS.length} achievements`)

  console.log('Seeding complete!')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
```

- [ ] **Step 2: Run seed to verify it works**

```bash
cd backend && npx prisma db seed
```

Expected: "Seeded 18 achievements" in output, no errors.

- [ ] **Step 3: Commit**

```bash
git add backend/prisma/seed.ts
git commit -m "feat(gamification): seed 18 achievement records"
```

---

## Task 3: Gamification service

**Files:**
- Create: `backend/src/modules/gamification/gamification.service.ts`

- [ ] **Step 1: Write failing tests first (see Task 4 — do that task first)**

(Skip to Task 4, then return here after tests are written and failing.)

- [ ] **Step 2: Create gamification.service.ts**

Create `backend/src/modules/gamification/gamification.service.ts`:

```ts
import { startOfWeek, subWeeks, endOfWeek } from 'date-fns'
import { prisma } from '../../config/database'
import { XPTrack, XPReason } from '@prisma/client'

// Level thresholds — index 0 = level 1
const LEVEL_THRESHOLDS = [0, 100, 300, 700, 1500, 3000, 6000, 10000]
const LEVEL_CLASSES = ['Peasant', 'Squire', 'Knight', 'Warrior', 'Champion', 'Hero', 'Titan', 'God']

export function levelFromXP(totalXP: number): number {
  let level = 1
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (totalXP >= LEVEL_THRESHOLDS[i]) level = i + 1
    else break
  }
  return level
}

export function classFromLevel(level: number): string {
  return LEVEL_CLASSES[level - 1] ?? 'Peasant'
}

export function xpToNextLevel(totalXP: number): { current: number; next: number; level: number } {
  const level = levelFromXP(totalXP)
  const current = LEVEL_THRESHOLDS[level - 1]
  const next = LEVEL_THRESHOLDS[level] ?? LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]
  return { current, next, level }
}

/**
 * Awards XP to a user for a given track/reason. Lazy-initialises UserLevel if missing.
 * Recalculates level and checks for level-up. Runs checkAchievements.
 * @returns new totals, whether level-up occurred, any new achievements unlocked
 */
export async function awardXP(
  userId: string,
  track: XPTrack,
  amount: number,
  reason: XPReason,
  metadata?: Record<string, unknown>
): Promise<{
  track: XPTrack
  amountEarned: number
  newXP: number
  leveledUp: boolean
  newLevel: number
  newClassName: string
  newAchievements: { key: string; name: string }[]
}> {
  // Record XP log
  await prisma.xPLog.create({
    data: { userId, track, amount, reason, metadata: metadata ?? undefined },
  })

  // Lazy-init UserLevel
  const existing = await prisma.userLevel.findUnique({ where: { userId_track: { userId, track } } })
  const prevLevel = existing?.level ?? 1
  const prevXP = existing?.totalXP ?? 0
  const newXP = prevXP + amount
  const newLevel = levelFromXP(newXP)

  await prisma.userLevel.upsert({
    where: { userId_track: { userId, track } },
    create: { userId, track, totalXP: newXP, level: newLevel },
    update: { totalXP: newXP, level: newLevel },
  })

  const leveledUp = newLevel > prevLevel
  const newAchievements = await checkAchievements(userId)

  return { track, amountEarned: amount, newXP, leveledUp, newLevel, newClassName: classFromLevel(newLevel), newAchievements }
}

/**
 * Evaluates all un-earned achievements and awards any newly met ones.
 * Returns keys of newly awarded achievements.
 */
export async function checkAchievements(userId: string): Promise<{ key: string; name: string }[]> {
  // Get already-earned achievement keys
  const earned = await prisma.userAchievement.findMany({
    where: { userId },
    select: { achievementKey: true },
  })
  const earnedKeys = new Set(earned.map(e => e.achievementKey))

  // Get all achievement names for display (used in return value)
  const allAchievements = await prisma.achievement.findMany({ select: { key: true, name: true } })
  const achievementNames = new Map(allAchievements.map(a => [a.key, a.name]))

  // Gather stats needed for evaluation
  const [streak, userLevels, fitnessXPLogs, weeklyGoalLogs, perfectDayLogs] =
    await Promise.all([
      prisma.streak.findUnique({ where: { userId } }),
      prisma.userLevel.findMany({ where: { userId } }),
      prisma.xPLog.findMany({
        where: { userId, track: 'FITNESS', reason: 'HABIT_COMPLETE' },
        select: { createdAt: true },
      }),
      prisma.xPLog.count({ where: { userId, reason: 'WEEKLY_GOAL' } }),
      prisma.xPLog.findMany({
        where: { userId, reason: 'PERFECT_DAY' },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ])

  const currentStreak = streak?.currentStreak ?? 0
  const totalTasksDone = streak?.totalTasksDone ?? 0
  const fitnessSessionCount = fitnessXPLogs.length
  const fitnessLevel = userLevels.find(l => l.track === 'FITNESS')?.level ?? 1
  const productivityLevel = userLevels.find(l => l.track === 'PRODUCTIVITY')?.level ?? 1
  const maxLevel = Math.max(fitnessLevel, productivityLevel)

  // Perfect week: 7 PERFECT_DAY logs in 7 consecutive calendar days
  const hasPerfectWeek = (() => {
    if (perfectDayLogs.length < 7) return false
    for (let i = 0; i <= perfectDayLogs.length - 7; i++) {
      let consecutive = true
      for (let j = 1; j < 7; j++) {
        const diff = Math.round(
          (new Date(perfectDayLogs[i + j].createdAt).getTime() -
            new Date(perfectDayLogs[i + j - 1].createdAt).getTime()) /
            86400000
        )
        if (diff !== 1) { consecutive = false; break }
      }
      if (consecutive) return true
    }
    return false
  })()

  // Never skip Monday: check HabitLogs for FITNESS goals on 4 consecutive Mondays
  const hasNeverSkipMonday = await (async () => {
    const now = new Date()
    const mondays: Date[] = []
    for (let w = 1; w <= 4; w++) {
      const weekStart = startOfWeek(subWeeks(now, w), { weekStartsOn: 1 })
      mondays.push(weekStart) // Monday of that week
    }
    for (const monday of mondays) {
      const fitnessGoals = await prisma.goal.findMany({
        where: { userId, track: 'FITNESS', isRecurring: true },
        select: { id: true },
      })
      if (fitnessGoals.length === 0) return false
      const logsOnMonday = await prisma.habitLog.count({
        where: {
          userId,
          goalId: { in: fitnessGoals.map(g => g.id) },
          date: monday,
          missed: false,
        },
      })
      if (logsOnMonday === 0) return false
    }
    return true
  })()

  // Month of steel: 30 consecutive days with at least one FITNESS habit done
  const hasMonthOfSteel = await (async () => {
    if (fitnessXPLogs.length < 30) return false
    const days = new Set(
      fitnessXPLogs.map(l =>
        new Date(l.createdAt).toISOString().split('T')[0]
      )
    )
    const now = new Date()
    for (let i = 0; i < 30; i++) {
      const d = new Date(now)
      d.setUTCDate(d.getUTCDate() - i)
      if (!days.has(d.toISOString().split('T')[0])) return false
    }
    return true
  })()

  // Evaluate all achievement conditions
  const conditions: Record<string, boolean> = {
    first_blood: fitnessSessionCount >= 1,
    iron_will: fitnessSessionCount >= 30,
    never_skip_monday: hasNeverSkipMonday,
    century_lifts: fitnessSessionCount >= 100,
    month_of_steel: hasMonthOfSteel,
    fitness_god: fitnessLevel >= 8,
    getting_started: totalTasksDone >= 1,
    century_club: totalTasksDone >= 100,
    perfect_week: hasPerfectWeek,
    weekly_crusher: weeklyGoalLogs >= 5,
    unstoppable: currentStreak >= 50,
    productivity_god: productivityLevel >= 8,
    week_warrior: currentStreak >= 7,
    month_strong: currentStreak >= 30,
    rise_knight: maxLevel >= 3,
    rise_champion: maxLevel >= 5,
    titan_rises: maxLevel >= 7,
    the_one: fitnessLevel >= 8 && productivityLevel >= 8,
  }

  const newAchievements: { key: string; name: string }[] = []
  for (const [key, met] of Object.entries(conditions)) {
    if (met && !earnedKeys.has(key)) {
      await prisma.userAchievement.create({ data: { userId, achievementKey: key } })
      newAchievements.push({ key, name: achievementNames.get(key) ?? key })
    }
  }
  return newAchievements
}

/**
 * Returns the full gamification profile for a user.
 */
export async function getProfile(userId: string) {
  const [userLevels, userAchievements, recentXP, allAchievements] = await Promise.all([
    prisma.userLevel.findMany({ where: { userId } }),
    prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
      orderBy: { earnedAt: 'desc' },
    }),
    prisma.xPLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.achievement.findMany({ orderBy: { key: 'asc' } }),
  ])

  const fitnessLevel = userLevels.find(l => l.track === 'FITNESS') ?? { totalXP: 0, level: 1 }
  const productivityLevel = userLevels.find(l => l.track === 'PRODUCTIVITY') ?? { totalXP: 0, level: 1 }
  const dominantLevel = fitnessLevel.level >= productivityLevel.level ? fitnessLevel : productivityLevel

  return {
    levels: {
      fitness: { ...fitnessLevel, class: classFromLevel(fitnessLevel.level), ...xpToNextLevel(fitnessLevel.totalXP) },
      productivity: { ...productivityLevel, class: classFromLevel(productivityLevel.level), ...xpToNextLevel(productivityLevel.totalXP) },
    },
    dominantClass: classFromLevel(dominantLevel.level),
    dominantLevel: dominantLevel.level,
    totalXP: fitnessLevel.totalXP + productivityLevel.totalXP,
    achievements: allAchievements.map(a => ({
      ...a,
      earned: userAchievements.some(ua => ua.achievementKey === a.key),
      earnedAt: userAchievements.find(ua => ua.achievementKey === a.key)?.earnedAt ?? null,
    })),
    recentXP,
  }
}

/**
 * Returns XP comparison between this week and last week.
 */
export async function getWeeklyComparison(userId: string) {
  const now = new Date()
  const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 })
  const thisWeekEnd = endOfWeek(now, { weekStartsOn: 1 })
  const lastWeekStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 })
  const lastWeekEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 })

  const [thisWeekXP, lastWeekXP, thisWeekPerfect, lastWeekPerfect, streak] = await Promise.all([
    prisma.xPLog.aggregate({
      where: { userId, createdAt: { gte: thisWeekStart, lte: thisWeekEnd } },
      _sum: { amount: true },
    }),
    prisma.xPLog.aggregate({
      where: { userId, createdAt: { gte: lastWeekStart, lte: lastWeekEnd } },
      _sum: { amount: true },
    }),
    prisma.xPLog.count({
      where: { userId, reason: 'PERFECT_DAY', createdAt: { gte: thisWeekStart, lte: thisWeekEnd } },
    }),
    prisma.xPLog.count({
      where: { userId, reason: 'PERFECT_DAY', createdAt: { gte: lastWeekStart, lte: lastWeekEnd } },
    }),
    prisma.streak.findUnique({ where: { userId }, select: { currentStreak: true } }),
  ])

  const thisXP = thisWeekXP._sum.amount ?? 0
  const lastXP = lastWeekXP._sum.amount ?? 0
  const xpDeltaPct = lastXP === 0 ? null : Math.round(((thisXP - lastXP) / lastXP) * 100)

  return {
    thisWeek: { xp: thisXP, perfectDays: thisWeekPerfect },
    lastWeek: { xp: lastXP, perfectDays: lastWeekPerfect },
    currentStreak: streak?.currentStreak ?? 0,
    xpDeltaPct,
    perfectDayDelta: thisWeekPerfect - lastWeekPerfect,
  }
}
```

- [ ] **Step 3: Verify types compile**

```bash
cd backend && npx tsc --noEmit
```

Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/gamification/gamification.service.ts
git commit -m "feat(gamification): add gamification service (awardXP, checkAchievements, getProfile, getWeeklyComparison)"
```

---

## Task 4: Gamification integration tests

**Files:**
- Create: `backend/src/modules/gamification/gamification.test.ts`

- [ ] **Step 1: Create test file**

Create `backend/src/modules/gamification/gamification.test.ts`:

```ts
import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb, testPrisma } from '../../../tests/helpers/testDb'
import { awardXP, levelFromXP, checkAchievements } from './gamification.service'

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

describe('levelFromXP', () => {
  it('returns level 1 for 0 XP', () => expect(levelFromXP(0)).toBe(1))
  it('returns level 2 for exactly 100 XP', () => expect(levelFromXP(100)).toBe(2))
  it('returns level 3 for 300 XP', () => expect(levelFromXP(300)).toBe(3))
  it('returns level 5 for 1500 XP', () => expect(levelFromXP(1500)).toBe(5))
  it('returns level 8 for 10000 XP', () => expect(levelFromXP(10000)).toBe(8))
  it('returns level 8 for XP beyond 10000', () => expect(levelFromXP(99999)).toBe(8))
  it('returns level 3 for 699 XP (just below Warrior threshold of 700)', () => expect(levelFromXP(699)).toBe(3))
})

describe('awardXP', () => {
  it('creates XPLog entry and initialises UserLevel', async () => {
    const result = await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    expect(result.newXP).toBe(10)
    expect(result.newLevel).toBe(1)
    expect(result.leveledUp).toBe(false)

    const log = await testPrisma.xPLog.findFirst({ where: { userId } })
    expect(log?.amount).toBe(10)
    expect(log?.track).toBe('PRODUCTIVITY')

    const level = await testPrisma.userLevel.findUnique({
      where: { userId_track: { userId, track: 'PRODUCTIVITY' } },
    })
    expect(level?.totalXP).toBe(10)
    expect(level?.level).toBe(1)
  })

  it('detects level-up when XP crosses threshold', async () => {
    const result = await awardXP(userId, 'PRODUCTIVITY', 100, 'HABIT_COMPLETE')
    expect(result.leveledUp).toBe(true)
    expect(result.newLevel).toBe(2)
  })

  it('accumulates XP across multiple calls', async () => {
    await awardXP(userId, 'FITNESS', 50, 'HABIT_COMPLETE')
    const second = await awardXP(userId, 'FITNESS', 60, 'HABIT_COMPLETE')
    expect(second.newXP).toBe(110)
    expect(second.newLevel).toBe(2) // crossed 100 threshold
  })

  it('treats FITNESS and PRODUCTIVITY as independent tracks', async () => {
    await awardXP(userId, 'FITNESS', 200, 'HABIT_COMPLETE')
    await awardXP(userId, 'PRODUCTIVITY', 50, 'HABIT_COMPLETE')

    const fitnessLevel = await testPrisma.userLevel.findUnique({
      where: { userId_track: { userId, track: 'FITNESS' } },
    })
    const productivityLevel = await testPrisma.userLevel.findUnique({
      where: { userId_track: { userId, track: 'PRODUCTIVITY' } },
    })
    expect(fitnessLevel?.totalXP).toBe(200)
    expect(productivityLevel?.totalXP).toBe(50)
  })
})

describe('checkAchievements — getting_started', () => {
  it('awards getting_started after first task completion XP', async () => {
    // Simulate totalTasksDone increment
    await testPrisma.streak.update({
      where: { userId },
      data: { totalTasksDone: 1 },
    })
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    const achievements = await testPrisma.userAchievement.findMany({ where: { userId } })
    expect(achievements.some(a => a.achievementKey === 'getting_started')).toBe(true)
  })

  it('does not double-award getting_started', async () => {
    await testPrisma.streak.update({ where: { userId }, data: { totalTasksDone: 5 } })
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    const achievements = await testPrisma.userAchievement.findMany({
      where: { userId, achievementKey: 'getting_started' },
    })
    expect(achievements).toHaveLength(1)
  })
})

describe('checkAchievements — level-based', () => {
  it('awards rise_knight when any track reaches level 3', async () => {
    await awardXP(userId, 'FITNESS', 300, 'HABIT_COMPLETE')
    const achievements = await testPrisma.userAchievement.findMany({ where: { userId } })
    expect(achievements.some(a => a.achievementKey === 'rise_knight')).toBe(true)
  })
})

describe('GET /api/gamification/profile', () => {
  beforeAll(async () => {
    // Seed achievements so the profile endpoint can return all 18.
    // resetDb() truncates the Achievement table; re-seed here to keep tests self-contained.
    const ACHIEVEMENT_KEYS = [
      'first_blood','iron_will','never_skip_monday','century_lifts','month_of_steel','fitness_god',
      'getting_started','century_club','perfect_week','weekly_crusher','unstoppable','productivity_god',
      'week_warrior','month_strong','rise_knight','rise_champion','titan_rises','the_one',
    ]
    for (const key of ACHIEVEMENT_KEYS) {
      await testPrisma.achievement.upsert({
        where: { key },
        update: {},
        create: { key, name: key, description: key, icon: '🏆', track: 'ANY' },
      })
    }
  })

  it('returns empty profile for new user', async () => {
    const res = await api.get('/api/gamification/profile').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.levels.fitness.totalXP).toBe(0)
    expect(res.body.data.levels.productivity.totalXP).toBe(0)
    expect(res.body.data.achievements).toHaveLength(18) // all seeded achievements
  })

  it('reflects XP after award', async () => {
    await awardXP(userId, 'FITNESS', 15, 'HABIT_COMPLETE')
    const res = await api.get('/api/gamification/profile').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.levels.fitness.totalXP).toBe(15)
  })

  it('returns 401 without auth', async () => {
    const res = await api.get('/api/gamification/profile')
    expect(res.status).toBe(401)
  })
})

describe('GET /api/gamification/weekly-comparison', () => {
  it('returns this week and last week XP and perfectDays', async () => {
    const res = await api.get('/api/gamification/weekly-comparison').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveProperty('thisWeek')
    expect(res.body.data).toHaveProperty('lastWeek')
    expect(res.body.data).toHaveProperty('currentStreak')
    expect(typeof res.body.data.thisWeek.xp).toBe('number')
    expect(typeof res.body.data.thisWeek.perfectDays).toBe('number')
  })

  it('returns 401 without auth', async () => {
    const res = await api.get('/api/gamification/weekly-comparison')
    expect(res.status).toBe(401)
  })
})

describe('GET /api/gamification/xp-history', () => {
  it('returns recent XP logs', async () => {
    await awardXP(userId, 'PRODUCTIVITY', 10, 'HABIT_COMPLETE')
    const res = await api.get('/api/gamification/xp-history?limit=5').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.xpLogs).toHaveLength(1)
    expect(res.body.data.xpLogs[0].amount).toBe(10)
  })
})
```

- [ ] **Step 2: Run tests — expect failures (service not wired yet)**

```bash
cd backend && npm test -- --testPathPattern="gamification"
```

Expected: FAIL (service functions exist but router not registered yet)

- [ ] **Step 3: Commit test file**

```bash
git add backend/src/modules/gamification/gamification.test.ts
git commit -m "test(gamification): add integration tests for XP service and profile endpoints"
```

---

## Task 5: Gamification router + controller + app registration

**Files:**
- Create: `backend/src/modules/gamification/gamification.controller.ts`
- Create: `backend/src/modules/gamification/gamification.router.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Create controller**

Create `backend/src/modules/gamification/gamification.controller.ts`:

```ts
import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { getProfile, getWeeklyComparison } from './gamification.service'
import { prisma } from '../../config/database'

export async function profile(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const data = await getProfile(userId)
  res.json(successResponse(data))
}

export async function weeklyComparison(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const data = await getWeeklyComparison(userId)
  res.json(successResponse(data))
}

export async function xpHistory(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const limit = Math.min(Number(req.query['limit'] ?? 20), 100)
  const xpLogs = await prisma.xPLog.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  res.json(successResponse({ xpLogs }))
}
```

- [ ] **Step 2: Create router**

Create `backend/src/modules/gamification/gamification.router.ts`:

```ts
import { Router } from 'express'
import { authenticate } from '../../middleware/auth.middleware'
import { asyncHandler } from '../../utils/asyncHandler'
import { profile, weeklyComparison, xpHistory } from './gamification.controller'

const gamificationRouter = Router()

gamificationRouter.get('/profile', authenticate, asyncHandler(profile))
gamificationRouter.get('/weekly-comparison', authenticate, asyncHandler(weeklyComparison))
gamificationRouter.get('/xp-history', authenticate, asyncHandler(xpHistory))

export default gamificationRouter
```

- [ ] **Step 3: Register router in app.ts**

In `backend/src/app.ts`, add after the medicines import line:

```ts
import gamificationRouter from './modules/gamification/gamification.router'
```

Add after `app.use('/api/medicines', medicinesRouter)`:

```ts
app.use('/api/gamification', gamificationRouter)
```

- [ ] **Step 4: Check what asyncHandler looks like (it may be named differently)**

```bash
grep -r "asyncHandler\|async.*handler\|wrapAsync" backend/src/utils/ backend/src/modules/auth/auth.router.ts
```

If it doesn't exist, the pattern used is direct async route handlers with a global error middleware. Look at an existing router to match the pattern — for example `backend/src/modules/analytics/analytics.router.ts` — and match that style exactly.

- [ ] **Step 5: Run gamification tests**

```bash
cd backend && npm test -- --testPathPattern="gamification"
```

Expected: All tests PASS. Fix any issues before committing.

- [ ] **Step 6: Run all backend tests to check for regressions**

```bash
cd backend && npm test
```

Expected: PASS, no regressions.

- [ ] **Step 7: Commit**

```bash
git add backend/src/modules/gamification/ backend/src/app.ts
git commit -m "feat(gamification): add gamification router and register in app"
```

---

## Task 6: Hook XP into task completion

**Files:**
- Modify: `backend/src/modules/tasks/tasks.service.ts`

- [ ] **Step 1: Write failing test for XP hook**

In `backend/src/modules/tasks/tasks.test.ts`, add a test in the `POST /api/tasks/:id/complete` describe block:

```ts
it('awards XP when task is completed', async () => {
  const task = await testPrisma.task.create({
    data: { title: 'XP task', status: 'TODO', userId },
  })
  const res = await api.post(`/api/tasks/${task.id}/complete`).set('Authorization', `Bearer ${token}`)
  expect(res.status).toBe(200)
  expect(res.body.data.xpResult).toBeDefined()
  expect(res.body.data.xpResult.newXP).toBeGreaterThan(0)

  const xpLog = await testPrisma.xPLog.findFirst({ where: { userId } })
  expect(xpLog).not.toBeNull()
  expect(xpLog?.reason).toBe('HABIT_COMPLETE')
  expect(xpLog?.track).toBe('PRODUCTIVITY') // no goal → PRODUCTIVITY
})

it('awards FITNESS XP for tasks linked to a FITNESS goal', async () => {
  const goal = await testPrisma.goal.create({
    data: {
      title: 'Gym',
      type: 'DAILY',
      track: 'FITNESS',
      isRecurring: true,
      startDate: new Date(),
      userId,
    },
  })
  const task = await testPrisma.task.create({
    data: { title: 'Lift weights', status: 'TODO', userId, isHabitTask: true },
  })
  await testPrisma.goalTask.create({ data: { goalId: goal.id, taskId: task.id } })

  await api.post(`/api/tasks/${task.id}/complete`).set('Authorization', `Bearer ${token}`)

  const xpLog = await testPrisma.xPLog.findFirst({ where: { userId } })
  expect(xpLog?.track).toBe('FITNESS')
  expect(xpLog?.amount).toBe(15)
})
```

- [ ] **Step 2: Run new tests to confirm they fail**

```bash
cd backend && npm test -- --testPathPattern="tasks.test"
```

Expected: new tests FAIL

- [ ] **Step 3: Update tasks.service.ts — completeTask**

In `backend/src/modules/tasks/tasks.service.ts`:

Add import at the top:

```ts
import { awardXP } from '../gamification/gamification.service'
import { XPTrack } from '@prisma/client'
```

Replace the `completeTask` function return with XP logic (add after the `if (existing.isHabitTask)` block):

```ts
  // Determine XP track from linked goal's track field
  let xpTrack: XPTrack = 'PRODUCTIVITY'
  let xpAmount = 10

  const linkedGoalTask = await prisma.goalTask.findFirst({
    where: { taskId: id },
    include: { goal: { select: { track: true } } },
  })
  if (linkedGoalTask?.goal.track === 'FITNESS') {
    xpTrack = 'FITNESS'
    xpAmount = 15
  }

  const xpResult = await awardXP(userId, xpTrack, xpAmount, 'HABIT_COMPLETE', {
    taskId: id,
    taskTitle: existing.title,
  })

  return { task, streakUpdated, xpResult }
```

- [ ] **Step 4: Run tests**

```bash
cd backend && npm test -- --testPathPattern="tasks.test"
```

Expected: all tests PASS including new ones

- [ ] **Step 5: Run full suite**

```bash
cd backend && npm test
```

Expected: PASS, no regressions

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/tasks/tasks.service.ts backend/src/modules/tasks/tasks.test.ts
git commit -m "feat(gamification): award XP on task completion, track derived from linked goal"
```

---

## Task 7: Hook XP into streak milestones

**Files:**
- Modify: `backend/src/modules/streaks/streaks.service.ts`

- [ ] **Step 1: Write failing test**

In `backend/src/modules/streaks/streaks.test.ts`, add:

```ts
it('awards 50 XP total (split 25+25) when streak hits 7', async () => {
  // Seed 6 existing completion log days (yesterday through 6 days ago)
  for (let i = 1; i <= 6; i++) {
    const d = subDays(new Date(), i)
    await testPrisma.taskCompletionLog.upsert({
      where: { userId_date: { userId, date: startOfDay(d) } },
      create: { userId, date: startOfDay(d), taskCount: 1 },
      update: {},
    })
  }
  await testPrisma.streak.update({
    where: { userId },
    data: { currentStreak: 6, lastActiveDate: startOfDay(subDays(new Date(), 1)) },
  })

  await handleTaskCompletion(userId, new Date())

  const fitnessXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'FITNESS', reason: 'STREAK_MILESTONE' } })
  const productivityXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'PRODUCTIVITY', reason: 'STREAK_MILESTONE' } })
  expect(fitnessXP?.amount).toBe(25)
  expect(productivityXP?.amount).toBe(25)
})

it('awards 150 XP total (split 75+75) when streak hits 30', async () => {
  // Seed 29 existing completion log days
  for (let i = 1; i <= 29; i++) {
    const d = subDays(new Date(), i)
    await testPrisma.taskCompletionLog.upsert({
      where: { userId_date: { userId, date: startOfDay(d) } },
      create: { userId, date: startOfDay(d), taskCount: 1 },
      update: {},
    })
  }
  await testPrisma.streak.update({
    where: { userId },
    data: { currentStreak: 29, lastActiveDate: startOfDay(subDays(new Date(), 1)) },
  })

  await handleTaskCompletion(userId, new Date())

  const fitnessXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'FITNESS', reason: 'STREAK_MILESTONE' } })
  const productivityXP = await testPrisma.xPLog.findFirst({ where: { userId, track: 'PRODUCTIVITY', reason: 'STREAK_MILESTONE' } })
  expect(fitnessXP?.amount).toBe(75)
  expect(productivityXP?.amount).toBe(75)
})
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && npm test -- --testPathPattern="streaks.test"
```

Expected: new test FAILS

- [ ] **Step 3: Update streaks.service.ts — handleTaskCompletion**

In `backend/src/modules/streaks/streaks.service.ts`:

Add import at the top:

```ts
import { awardXP } from '../gamification/gamification.service'
```

After the `prisma.streak.update` call (where `newStreak` and `longestStreak` are computed), add:

```ts
  // Streak milestone XP — split equally between both tracks
  if (newStreak === 7) {
    await awardXP(userId, 'FITNESS', 25, 'STREAK_MILESTONE', { streakLength: 7 })
    await awardXP(userId, 'PRODUCTIVITY', 25, 'STREAK_MILESTONE', { streakLength: 7 })
  } else if (newStreak === 30) {
    await awardXP(userId, 'FITNESS', 75, 'STREAK_MILESTONE', { streakLength: 30 })
    await awardXP(userId, 'PRODUCTIVITY', 75, 'STREAK_MILESTONE', { streakLength: 30 })
  }
```

Place this **after** the `prisma.streak.update` call and **before** `return true`.

- [ ] **Step 4: Run tests**

```bash
cd backend && npm test -- --testPathPattern="streaks.test"
```

Expected: all tests PASS

- [ ] **Step 5: Run full suite**

```bash
cd backend && npm test
```

Expected: PASS, no regressions

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/streaks/streaks.service.ts backend/src/modules/streaks/streaks.test.ts
git commit -m "feat(gamification): award XP split at 7-day and 30-day streak milestones"
```

---

## Task 8: Hook XP into goal completion

**Files:**
- Modify: `backend/src/modules/goals/goals.service.ts`

- [ ] **Step 1: Write failing test**

In `backend/src/modules/goals/goals.test.ts`, add:

```ts
it('awards 75 PRODUCTIVITY XP when a non-recurring goal is completed', async () => {
  const endOfToday = new Date()
  endOfToday.setHours(23, 59, 59, 999)
  const goalRes = await api.post('/api/goals')
    .set('Authorization', `Bearer ${token}`)
    .send({ title: 'Finish book', type: 'DAILY', startDate: new Date().toISOString(), targetDate: endOfToday.toISOString() })
  const goalId = goalRes.body.data.goal.id

  // Add a task and complete it
  const taskRes = await api.post('/api/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Read chapter' })
  const taskId = taskRes.body.data.task.id
  await api.post(`/api/goals/${goalId}/tasks`).set('Authorization', `Bearer ${token}`).send({ taskId })
  await api.post(`/api/tasks/${taskId}/complete`).set('Authorization', `Bearer ${token}`)

  const xpLog = await testPrisma.xPLog.findFirst({ where: { userId, reason: 'WEEKLY_GOAL' } })
  expect(xpLog).not.toBeNull()
  expect(xpLog?.amount).toBe(75)
  expect(xpLog?.track).toBe('PRODUCTIVITY')
})
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && npm test -- --testPathPattern="goals.test"
```

Expected: new test FAILS

- [ ] **Step 3: Update goals.service.ts — checkAndCompleteGoal**

In `backend/src/modules/goals/goals.service.ts`:

Add import at the top:

```ts
import { awardXP } from '../gamification/gamification.service'
```

In `checkAndCompleteGoal`, after the `createNotification` call, add a guard so recurring goals never receive WEEKLY_GOAL XP:

```ts
      // Only award WEEKLY_GOAL XP for non-recurring goals (spec §XP Earning Rules)
      if (!goal.isRecurring) {
        await awardXP(userId, 'PRODUCTIVITY', 75, 'WEEKLY_GOAL', { goalId, goalTitle: goal.title })
      }
```

- [ ] **Step 4: Run tests**

```bash
cd backend && npm test -- --testPathPattern="goals.test"
```

Expected: all tests PASS

- [ ] **Step 5: Run full suite**

```bash
cd backend && npm test
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/goals/goals.service.ts backend/src/modules/goals/goals.test.ts
git commit -m "feat(gamification): award 75 XP when non-recurring goal is completed"
```

---

## Task 9: Goal track field (backend + frontend types)

**Files:**
- Modify: `backend/src/modules/goals/goals.schema.ts`
- Modify: `backend/src/modules/goals/goals.service.ts`
- Modify: `frontend/src/types/goal.types.ts`
- Modify: `frontend/src/services/goals.service.ts`

- [ ] **Step 1: Update backend goal schema**

In `backend/src/modules/goals/goals.schema.ts`, add `track` to `createGoalSchema` and `updateGoalSchema`:

```ts
// In createGoalSchema .object({ ... }):
track: z.enum(['FITNESS', 'PRODUCTIVITY']).optional().default('PRODUCTIVITY'),
```

```ts
// In updateGoalSchema .object({ ... }):
track: z.enum(['FITNESS', 'PRODUCTIVITY']).optional(),
```

- [ ] **Step 2: Update GOAL_SELECT and createGoal/updateGoal in goals.service.ts**

In the `GOAL_SELECT` const, add `track: true`.

In `createGoal`, add `track` to the `prisma.goal.create` data block:

```ts
track: (data.track as 'FITNESS' | 'PRODUCTIVITY') ?? 'PRODUCTIVITY',
```

Add `track` to `createGoal`'s data parameter type:

```ts
track?: string
```

In `updateGoal`, add `track` to the update:

```ts
...(data.track !== undefined && { track: data.track as 'FITNESS' | 'PRODUCTIVITY' }),
```

Add `track` to `updateGoal`'s data parameter type:

```ts
track?: string
```

- [ ] **Step 3: Update frontend Goal type**

In `frontend/src/types/goal.types.ts`, add to the `Goal` interface:

```ts
track?: 'FITNESS' | 'PRODUCTIVITY'
```

- [ ] **Step 4: Update frontend goals service**

In `frontend/src/services/goals.service.ts`, add `track?: string` to the `createGoal` input type and include it in the request body.

- [ ] **Step 5: Run backend tests**

```bash
cd backend && npm test
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/goals/goals.schema.ts backend/src/modules/goals/goals.service.ts frontend/src/types/goal.types.ts frontend/src/services/goals.service.ts
git commit -m "feat(gamification): add GoalTrack field to goals backend and frontend types"
```

---

## Task 10: Perfect day cron endpoint

**Files:**
- Modify: `backend/src/modules/cron/cron.router.ts`
- Modify: `backend/vercel.json`

- [ ] **Step 1: Add perfect day cron handler to cron.router.ts**

In `backend/src/modules/cron/cron.router.ts`, add import:

```ts
import { awardXP } from '../gamification/gamification.service'
import { startOfDay, endOfDay } from 'date-fns'
import { prisma } from '../../config/database'
```

Add after the last existing cron route, before `export default cronRouter`:

```ts
cronRouter.post('/check-perfect-days', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    const today = startOfDay(new Date())
    const todayEnd = endOfDay(new Date())

    // Find all users who had at least one task today
    const usersWithTasks = await prisma.task.groupBy({
      by: ['userId'],
      where: {
        scheduledAt: { gte: today, lte: todayEnd },
        status: { not: 'CANCELLED' },
      },
    })

    for (const { userId } of usersWithTasks) {
      // Check if all non-cancelled tasks for today are DONE
      const [total, done] = await Promise.all([
        prisma.task.count({
          where: { userId, scheduledAt: { gte: today, lte: todayEnd }, status: { not: 'CANCELLED' } },
        }),
        prisma.task.count({
          where: { userId, scheduledAt: { gte: today, lte: todayEnd }, status: 'DONE' },
        }),
      ])

      if (total > 0 && total === done) {
        // Check idempotency — don't award twice for same day
        const alreadyAwarded = await prisma.xPLog.findFirst({
          where: {
            userId,
            reason: 'PERFECT_DAY',
            createdAt: { gte: today, lte: todayEnd },
          },
        })
        if (!alreadyAwarded) {
          await awardXP(userId, 'PRODUCTIVITY', 25, 'PERFECT_DAY')
        }
      }
    }

    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error checking perfect days', err)
    res.status(500).json({ error: 'Failed' })
  }
})
```

- [ ] **Step 2: Add cron schedule to vercel.json**

In `backend/vercel.json`, add to the `crons` array:

```json
{
  "path": "/api/cron/check-perfect-days",
  "schedule": "55 23 * * *"
}
```

- [ ] **Step 3: Verify types compile**

```bash
cd backend && npx tsc --noEmit
```

Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/cron/cron.router.ts backend/vercel.json
git commit -m "feat(gamification): add perfect-day cron endpoint firing at 23:55 UTC"
```

---

## Task 11: Frontend types + service + hooks

**Files:**
- Create: `frontend/src/types/gamification.types.ts`
- Create: `frontend/src/services/gamification.service.ts`
- Create: `frontend/src/hooks/useGamification.ts`

- [ ] **Step 1: Create types**

Create `frontend/src/types/gamification.types.ts`:

```ts
export type XPTrack = 'FITNESS' | 'PRODUCTIVITY'
export type XPReason = 'HABIT_COMPLETE' | 'STREAK_MILESTONE' | 'PERFECT_DAY' | 'WEEKLY_GOAL'

export interface XPLog {
  id: string
  track: XPTrack
  amount: number
  reason: XPReason
  metadata?: Record<string, unknown>
  createdAt: string
}

export interface TrackLevel {
  totalXP: number
  level: number
  class: string
  current: number // XP threshold for current level
  next: number    // XP threshold for next level
}

export interface AchievementRecord {
  id: string
  key: string
  name: string
  description: string
  icon: string
  track: string // 'FITNESS' | 'PRODUCTIVITY' | 'ANY'
  earned: boolean
  earnedAt: string | null
}

export interface GamificationProfile {
  levels: {
    fitness: TrackLevel
    productivity: TrackLevel
  }
  dominantClass: string
  dominantLevel: number
  totalXP: number
  achievements: AchievementRecord[]
  recentXP: XPLog[]
}

export interface WeeklyComparison {
  thisWeek: { xp: number; perfectDays: number }
  lastWeek: { xp: number; perfectDays: number }
  currentStreak: number
  xpDeltaPct: number | null
  perfectDayDelta: number
}

export interface XPResult {
  track: 'FITNESS' | 'PRODUCTIVITY'
  amountEarned: number
  newXP: number
  leveledUp: boolean
  newLevel: number
  newClassName: string
  newAchievements: { key: string; name: string }[]
}
```

- [ ] **Step 2: Create service**

Create `frontend/src/services/gamification.service.ts`:

```ts
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { GamificationProfile, WeeklyComparison, XPLog } from '@/types/gamification.types'

export const gamificationService = {
  getProfile: async (): Promise<GamificationProfile> => {
    const { data } = await api.get<ApiResponse<GamificationProfile>>('/api/gamification/profile')
    return data.data
  },

  getWeeklyComparison: async (): Promise<WeeklyComparison> => {
    const { data } = await api.get<ApiResponse<WeeklyComparison>>('/api/gamification/weekly-comparison')
    return data.data
  },

  getXPHistory: async (limit = 20): Promise<{ xpLogs: XPLog[] }> => {
    const { data } = await api.get<ApiResponse<{ xpLogs: XPLog[] }>>(`/api/gamification/xp-history?limit=${limit}`)
    return data.data
  },
}
```

- [ ] **Step 3: Create hooks**

Create `frontend/src/hooks/useGamification.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { gamificationService } from '@/services/gamification.service'

export function useProfile() {
  return useQuery({
    queryKey: ['gamification', 'profile'],
    queryFn: gamificationService.getProfile,
  })
}

export function useWeeklyComparison() {
  return useQuery({
    queryKey: ['gamification', 'weekly-comparison'],
    queryFn: gamificationService.getWeeklyComparison,
  })
}

export function useXPHistory(limit = 20) {
  return useQuery({
    queryKey: ['gamification', 'xp-history', limit],
    queryFn: () => gamificationService.getXPHistory(limit),
  })
}
```

- [ ] **Step 4: Verify types compile**

```bash
cd frontend && npx tsc --noEmit
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/types/gamification.types.ts frontend/src/services/gamification.service.ts frontend/src/hooks/useGamification.ts
git commit -m "feat(gamification): add frontend types, service, and React Query hooks"
```

---

## Task 12: Gamification UI components

**Files:**
- Create: `frontend/src/components/gamification/LevelBadge.tsx`
- Create: `frontend/src/components/gamification/XPTrackCard.tsx`
- Create: `frontend/src/components/gamification/WeeklyComparison.tsx`
- Create: `frontend/src/components/gamification/AchievementGrid.tsx`
- Create: `frontend/src/components/gamification/ProfileHero.tsx`

- [ ] **Step 1: Create LevelBadge**

Create `frontend/src/components/gamification/LevelBadge.tsx`:

```tsx
'use client'
import React from 'react'

const CLASS_EMOJI: Record<string, string> = {
  Peasant: '🌱', Squire: '🛡️', Knight: '⚔️', Warrior: '💪',
  Champion: '🏆', Hero: '🌟', Titan: '🌋', God: '👑',
}

interface LevelBadgeProps {
  className?: string
  level: number
  classTitle: string
  size?: 'sm' | 'md'
}

export function LevelBadge({ level, classTitle, size = 'md', className = '' }: LevelBadgeProps) {
  const emoji = CLASS_EMOJI[classTitle] ?? '⚔️'
  const textSize = size === 'sm' ? 'text-xs' : 'text-sm'
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${textSize} ${className}`}>
      <span>{emoji}</span>
      <span>Level {level}</span>
      <span className="text-muted-foreground">·</span>
      <span>{classTitle}</span>
    </span>
  )
}
```

- [ ] **Step 2: Create XPTrackCard**

Create `frontend/src/components/gamification/XPTrackCard.tsx`:

```tsx
'use client'
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import type { TrackLevel } from '@/types/gamification.types'

interface XPTrackCardProps {
  track: 'FITNESS' | 'PRODUCTIVITY'
  data: TrackLevel
}

const TRACK_CONFIG = {
  FITNESS: {
    label: '🏋️ Fitness XP',
    gradient: 'linear-gradient(90deg,#ef4444,#f97316)',
    color: 'text-orange-400',
  },
  PRODUCTIVITY: {
    label: '⚡ Productivity XP',
    gradient: 'linear-gradient(90deg,#6366f1,#8b5cf6)',
    color: 'text-indigo-400',
  },
}

export function XPTrackCard({ track, data }: XPTrackCardProps) {
  const config = TRACK_CONFIG[track]
  const rangeXP = data.next - data.current
  const progressXP = data.totalXP - data.current
  const pct = rangeXP === 0 ? 100 : Math.min(100, Math.round((progressXP / rangeXP) * 100))
  const toNext = data.next - data.totalXP

  return (
    <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
      <CardContent className="p-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-semibold">{config.label}</span>
          <span className="text-xs text-muted-foreground">{data.class} · Lvl {data.level}</span>
        </div>
        <div className="h-1.5 bg-[#1e2d40] rounded-full mb-2 overflow-hidden">
          <div
            data-testid="xp-progress-bar"
            style={{ width: `${pct}%`, background: config.gradient }}
            className="h-full rounded-full transition-all"
          />
        </div>
        <div className="text-xs text-muted-foreground">
          {data.totalXP.toLocaleString()} / {data.next.toLocaleString()} XP · {toNext.toLocaleString()} to {/* next class */}
          {['Peasant','Squire','Knight','Warrior','Champion','Hero','Titan','God'][data.level] ?? 'Max'}
        </div>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 3: Create WeeklyComparison**

Create `frontend/src/components/gamification/WeeklyComparison.tsx`:

```tsx
'use client'
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { useWeeklyComparison } from '@/hooks/useGamification'

export function WeeklyComparison() {
  const { data, isLoading } = useWeeklyComparison()

  if (isLoading) {
    return <div className="h-24 bg-[#111827] rounded-xl animate-pulse" />
  }

  if (!data) return null

  const xpDelta = data.xpDeltaPct
  const xpDeltaStr = xpDelta === null ? '—' : xpDelta > 0 ? `↑ ${xpDelta}% vs last` : xpDelta < 0 ? `↓ ${Math.abs(xpDelta)}% vs last` : '→ same as last'
  const xpColor = xpDelta === null || xpDelta === 0 ? 'text-amber-400' : xpDelta > 0 ? 'text-emerald-400' : 'text-red-400'

  const pdDelta = data.perfectDayDelta
  const pdStr = pdDelta > 0 ? `↑ was ${data.lastWeek.perfectDays}` : pdDelta < 0 ? `↓ was ${data.lastWeek.perfectDays}` : '→ same as last'
  const pdColor = pdDelta > 0 ? 'text-emerald-400' : pdDelta < 0 ? 'text-red-400' : 'text-amber-400'

  return (
    <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
      <CardContent className="p-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">This Week vs Last Week</p>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-lg font-bold text-emerald-400">+{data.thisWeek.xp} XP</div>
            <div className="text-xs text-muted-foreground mt-0.5">This week</div>
            <div className={`text-xs mt-1 ${xpColor}`}>{xpDeltaStr}</div>
          </div>
          <div>
            <div className="text-lg font-bold">🔥 {data.currentStreak}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Day streak</div>
            <div className="text-xs mt-1 text-muted-foreground">current</div>
          </div>
          <div>
            <div className="text-lg font-bold">{data.thisWeek.perfectDays}/7</div>
            <div className="text-xs text-muted-foreground mt-0.5">Perfect days</div>
            <div className={`text-xs mt-1 ${pdColor}`}>{pdStr}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 4: Create AchievementGrid**

Create `frontend/src/components/gamification/AchievementGrid.tsx`:

```tsx
'use client'
import React from 'react'
import type { AchievementRecord } from '@/types/gamification.types'

interface AchievementGridProps {
  achievements: AchievementRecord[]
}

const TRACK_COLOR: Record<string, string> = {
  FITNESS: 'border-emerald-500',
  PRODUCTIVITY: 'border-indigo-500',
  ANY: 'border-amber-500',
}

export function AchievementGrid({ achievements }: AchievementGridProps) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">
        Achievements{' '}
        <span className="text-indigo-400">{achievements.filter(a => a.earned).length}/{achievements.length}</span>
      </p>
      <div className="grid grid-cols-6 gap-2">
        {achievements.map((a) => (
          <div
            key={a.key}
            title={a.earned ? `${a.name}: ${a.description}` : '???'}
            className={`rounded-xl p-2.5 text-center border ${
              a.earned
                ? `bg-[#111827] ${TRACK_COLOR[a.track] ?? 'border-indigo-500'}`
                : 'bg-[#0d1420] border-dashed border-[#1e2d40] opacity-50'
            }`}
          >
            <div className={`text-xl ${a.earned ? '' : 'grayscale'}`} style={a.earned ? {} : { filter: 'grayscale(1)' }}>
              {a.earned ? a.icon : '🔒'}
            </div>
            <div className={`text-[9px] mt-1 leading-tight ${a.earned ? (TRACK_COLOR[a.track] ? 'text-current' : 'text-indigo-400') : 'text-muted-foreground'}`}>
              {a.earned ? a.name : '???'}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Create ProfileHero**

Create `frontend/src/components/gamification/ProfileHero.tsx`:

```tsx
'use client'
import React from 'react'

const CLASS_EMOJI: Record<string, string> = {
  Peasant: '🌱', Squire: '🛡️', Knight: '⚔️', Warrior: '💪',
  Champion: '🏆', Hero: '🌟', Titan: '🌋', God: '👑',
}

interface ProfileHeroProps {
  name: string
  dominantClass: string
  dominantLevel: number
  totalXP: number
  memberSince: string
}

export function ProfileHero({ name, dominantClass, dominantLevel, totalXP, memberSince }: ProfileHeroProps) {
  const emoji = CLASS_EMOJI[dominantClass] ?? '⚔️'
  const since = new Date(memberSince).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="flex items-center gap-5 mb-7">
      <div className="relative">
        <div className="w-[72px] h-[72px] rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-3xl">
          {emoji}
        </div>
        <div className="absolute -bottom-1 -right-1 bg-amber-500 text-black text-[10px] font-bold rounded-lg px-1.5 py-0.5">
          {dominantClass.toUpperCase()}
        </div>
      </div>
      <div>
        <div className="text-xl font-bold">{name}</div>
        <div className="text-indigo-400 text-sm font-semibold mt-0.5">{dominantClass} · Level {dominantLevel}</div>
        <div className="text-muted-foreground text-xs mt-0.5">Member since {since}</div>
      </div>
      <div className="ml-auto text-right">
        <div className="text-2xl font-extrabold text-amber-400">{totalXP.toLocaleString()}</div>
        <div className="text-xs text-muted-foreground">Total XP</div>
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Verify types compile**

```bash
cd frontend && npx tsc --noEmit
```

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/gamification/
git commit -m "feat(gamification): add LevelBadge, XPTrackCard, WeeklyComparison, AchievementGrid, ProfileHero components"
```

---

## Task 13: GamificationWidget + Profile page

**Files:**
- Create: `frontend/src/components/gamification/GamificationWidget.tsx`
- Create: `frontend/src/app/(app)/profile/page.tsx`

- [ ] **Step 1: Create GamificationWidget**

Create `frontend/src/components/gamification/GamificationWidget.tsx`:

```tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { LevelBadge } from './LevelBadge'
import { useProfile } from '@/hooks/useGamification'

export function GamificationWidget() {
  const { data, isLoading } = useProfile()

  if (isLoading) {
    return <div className="h-16 bg-[#111827] rounded-xl animate-pulse" />
  }

  if (!data) return null

  const dominant = data.levels.fitness.level >= data.levels.productivity.level
    ? data.levels.fitness
    : data.levels.productivity
  const dominantTrack = data.levels.fitness.level >= data.levels.productivity.level ? 'FITNESS' : 'PRODUCTIVITY'

  const rangeXP = dominant.next - dominant.current
  const progressXP = dominant.totalXP - dominant.current
  const pct = rangeXP === 0 ? 100 : Math.min(100, Math.round((progressXP / rangeXP) * 100))

  // XP earned today
  const todayXP = data.recentXP
    .filter(log => {
      const d = new Date(log.createdAt)
      const today = new Date()
      return d.getUTCFullYear() === today.getUTCFullYear() &&
        d.getUTCMonth() === today.getUTCMonth() &&
        d.getUTCDate() === today.getUTCDate()
    })
    .reduce((sum, l) => sum + l.amount, 0)

  const gradient = dominantTrack === 'FITNESS'
    ? 'linear-gradient(90deg,#ef4444,#f97316)'
    : 'linear-gradient(90deg,#6366f1,#8b5cf6)'

  return (
    <Link href="/profile">
      <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl hover:border-indigo-500/50 transition-colors cursor-pointer">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <LevelBadge level={dominant.level} classTitle={dominant.class} size="sm" className="flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="h-1.5 bg-[#1e2d40] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: gradient }} />
              </div>
            </div>
            <div className="text-xs font-semibold text-indigo-400 flex-shrink-0">+{todayXP} XP today</div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
```

- [ ] **Step 2: Create Profile page**

Create `frontend/src/app/(app)/profile/page.tsx`:

```tsx
'use client'
import React from 'react'
import { ProfileHero } from '@/components/gamification/ProfileHero'
import { XPTrackCard } from '@/components/gamification/XPTrackCard'
import { WeeklyComparison } from '@/components/gamification/WeeklyComparison'
import { AchievementGrid } from '@/components/gamification/AchievementGrid'
import { useProfile } from '@/hooks/useGamification'
import { useAuth } from '@/hooks/useAuth'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function ProfilePage() {
  const { data: profile, isLoading, isError } = useProfile()
  const { user } = useAuth()

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        {[1, 2, 3].map(i => <div key={i} className="h-24 bg-[#111827] rounded-xl animate-pulse" />)}
      </div>
    )
  }

  if (isError || !profile) {
    return <div className="p-6 text-destructive text-sm">Failed to load profile.</div>
  }

  return (
    <FadeContentAny className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-bold">
        <ShinyText>Profile</ShinyText>
      </h1>

      <ProfileHero
        name={user?.name ?? 'You'}
        dominantClass={profile.dominantClass}
        dominantLevel={profile.dominantLevel}
        totalXP={profile.totalXP}
        memberSince={user?.createdAt ?? new Date().toISOString()}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <XPTrackCard track="FITNESS" data={profile.levels.fitness} />
        <XPTrackCard track="PRODUCTIVITY" data={profile.levels.productivity} />
      </div>

      <WeeklyComparison />

      <AchievementGrid achievements={profile.achievements} />
    </FadeContentAny>
  )
}
```

- [ ] **Step 3: Check useAuth hook exists and exports `user` with `name` and `createdAt`**

```bash
grep -r "useAuth\|user\.name\|user\.createdAt" frontend/src/hooks/ frontend/src/stores/ 2>/dev/null | head -20
```

If `useAuth` doesn't expose `createdAt`, look at the auth store and add it, or substitute `user?.name ?? 'Champion'` as the name fallback.

- [ ] **Step 4: Verify types compile**

```bash
cd frontend && npx tsc --noEmit
```

Expected: PASS. Fix any import errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/gamification/GamificationWidget.tsx frontend/src/app/\(app\)/profile/page.tsx
git commit -m "feat(gamification): add GamificationWidget and /profile page"
```

---

## Task 14: Dashboard widget + navigation

**Files:**
- Modify: `frontend/src/components/dashboard/DashboardGrid.tsx`
- Modify: `frontend/src/components/layout/Sidebar.tsx`
- Modify: `frontend/src/components/layout/BottomNav.tsx`

- [ ] **Step 1: Add GamificationWidget to DashboardGrid**

In `frontend/src/components/dashboard/DashboardGrid.tsx`:

Add import:
```ts
import { GamificationWidget } from '@/components/gamification/GamificationWidget'
```

Insert between the Streak/Goals section and the Habits section (between the closing `</div>` of the Progress grid and the `<p>Habits</p>` label):

```tsx
      {/* XP Widget */}
      <GamificationWidget />
```

- [ ] **Step 2: Add Profile to Sidebar**

In `frontend/src/components/layout/Sidebar.tsx`:

Add `Trophy` to the lucide import:
```ts
import { LayoutDashboard, CheckSquare, Target, BarChart3, Settings, Pill, Trophy } from 'lucide-react'
```

Add to `navItems` array (after Analytics, before Medicines):
```ts
  { href: '/profile', label: 'Profile', icon: Trophy },
```

- [ ] **Step 3: Add Profile to BottomNav**

In `frontend/src/components/layout/BottomNav.tsx`:

Add `Trophy` to the lucide import:
```ts
import { LayoutDashboard, CheckSquare, Target, BarChart3, Settings, Pill, Trophy } from 'lucide-react'
```

Add to `navItems` array (same position as sidebar):
```ts
  { href: '/profile', label: 'Profile', icon: Trophy },
```

- [ ] **Step 4: Verify types compile**

```bash
cd frontend && npx tsc --noEmit
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/dashboard/DashboardGrid.tsx frontend/src/components/layout/Sidebar.tsx frontend/src/components/layout/BottomNav.tsx
git commit -m "feat(gamification): add GamificationWidget to dashboard and Profile link to nav"
```

---

## Task 15: XP toast notifications on task completion

**Files:**
- Modify: `frontend/src/hooks/useTasks.ts`

The `completeTask` API response now includes `xpResult: { amountEarned, newXP, leveledUp, newLevel, newClassName, newAchievements }`. Show toasts when the mutation succeeds.

- [ ] **Step 1: Update useCompleteTask in useTasks.ts**

Find the `useCompleteTask` hook (or add it if missing). Check the existing hook and look at what `tasksService.completeTask` returns.

Add sonner toast import at the top of the file:
```ts
import { toast } from 'sonner'
```

In `useCompleteTask`'s `onSuccess` callback, add:

```ts
onSuccess: (data) => {
  queryClient.invalidateQueries({ queryKey: ['tasks'] })
  queryClient.invalidateQueries({ queryKey: ['gamification'] })

  const xp = data?.xpResult
  if (xp) {
    // Show XP earned (amountEarned is the delta, not cumulative; track is explicit from the backend)
    const trackLabel = xp.track === 'FITNESS' ? 'Fitness' : 'Productivity'
    toast.success(`+${xp.amountEarned} ${trackLabel} XP`, { duration: 3000 })
    if (xp.leveledUp) {
      // newClassName is the RPG class name (e.g. "Warrior"), not the level number
      toast.success(`Level up! You are now a ${xp.newClassName}`, { duration: 5000 })
    }
    for (const achievement of (xp.newAchievements ?? [])) {
      // achievement.name is the display name (e.g. "Week Warrior"), not the raw key
      toast.success(`Achievement unlocked: ${achievement.name}`, { duration: 5000 })
    }
  }
},
```

Also add `queryClient.invalidateQueries({ queryKey: ['gamification'] })` on any existing `onSuccess` in `useCompleteTask` to keep the profile widget fresh.

- [ ] **Step 2: Check that sonner Toaster is in the app**

```bash
grep -r "Toaster\|sonner" frontend/src/app/ frontend/src/components/ 2>/dev/null | head -5
```

If `<Toaster />` is not in the root layout, add it.

- [ ] **Step 3: Verify types compile**

```bash
cd frontend && npx tsc --noEmit
```

Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add frontend/src/hooks/useTasks.ts
git commit -m "feat(gamification): show XP toast notifications on task completion"
```

---

## Task 16: Goal form — Fitness toggle

**Files:**
- Modify: `frontend/src/components/goals/GoalForm.tsx`

- [ ] **Step 1: Add fitness toggle to GoalForm**

In `frontend/src/components/goals/GoalForm.tsx`:

Update the Zod schema to add `track`:
```ts
const goalSchema = z.object({
  // ... existing fields ...
  track: z.enum(['FITNESS', 'PRODUCTIVITY']).default('PRODUCTIVITY'),
})
```

Update `defaultValues`:
```ts
track: 'PRODUCTIVITY',
```

Add `watch('track')` and `watch('isRecurring')` references (they already exist for `isRecurring`).

Add the following toggle **inside the form, after the "Repeat" toggle, but only when `isRecurring` is true**:

```tsx
{isRecurring && (
  <div className="flex items-center justify-between">
    <div>
      <Label htmlFor="track">Fitness goal</Label>
      <p className="text-xs text-muted-foreground mt-0.5">Earns Fitness XP instead of Productivity XP</p>
    </div>
    <button
      id="track"
      type="button"
      role="switch"
      aria-checked={watch('track') === 'FITNESS'}
      onClick={() => setValue('track', watch('track') === 'FITNESS' ? 'PRODUCTIVITY' : 'FITNESS')}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        watch('track') === 'FITNESS' ? 'bg-orange-500' : 'bg-[#2a2f3d]'
      }`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
        watch('track') === 'FITNESS' ? 'translate-x-6' : 'translate-x-1'
      }`} />
    </button>
  </div>
)}
```

Update `onSubmit` to include `track`:
```ts
await createGoal.mutateAsync({
  ...values,
  track: values.track,
  targetDate: values.isRecurring ? undefined : values.targetDate,
})
```

Update `goalsService.createGoal` call signature in `frontend/src/services/goals.service.ts` to include `track?: string` in the request data (already done in Task 9).

- [ ] **Step 2: Verify types compile**

```bash
cd frontend && npx tsc --noEmit
```

Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/goals/GoalForm.tsx
git commit -m "feat(gamification): add Fitness goal toggle to goal creation form"
```

---

## Task 17: Frontend component tests

**Files:**
- Create: `frontend/src/components/gamification/__tests__/GamificationWidget.test.tsx`
- Create: `frontend/src/components/gamification/__tests__/AchievementGrid.test.tsx`
- Create: `frontend/src/components/gamification/__tests__/XPTrackCard.test.tsx`

Reference existing test patterns in `frontend/src/components/dashboard/__tests__/`.

- [ ] **Step 1: Create XPTrackCard tests**

Create `frontend/src/components/gamification/__tests__/XPTrackCard.test.tsx`:

```tsx
import React from 'react'
import { render, screen } from '@testing-library/react'
import { XPTrackCard } from '../XPTrackCard'

const fitnessData = {
  totalXP: 840,
  level: 4,
  class: 'Warrior',
  current: 700,
  next: 1500,
}

describe('XPTrackCard', () => {
  it('renders track label', () => {
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    expect(screen.getByText(/Fitness XP/i)).toBeInTheDocument()
  })

  it('renders level and class', () => {
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    expect(screen.getByText(/Warrior · Lvl 4/i)).toBeInTheDocument()
  })

  it('sets progress bar width proportional to XP progress', () => {
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    const bar = screen.getByTestId('xp-progress-bar')
    // (840-700)/(1500-700) = 140/800 = 17.5% → Math.round = 18%
    expect(bar.style.width).toBe('18%')
  })

  it('caps progress bar at 100%', () => {
    const maxed = { totalXP: 10000, level: 8, class: 'God', current: 10000, next: 10000 }
    render(<XPTrackCard track="PRODUCTIVITY" data={maxed} />)
    const bar = screen.getByTestId('xp-progress-bar')
    expect(bar.style.width).toBe('100%')
  })
})
```

- [ ] **Step 2: Run XPTrackCard tests**

```bash
cd frontend && npm test -- --testPathPattern="XPTrackCard"
```

Expected: PASS

- [ ] **Step 3: Create AchievementGrid tests**

Create `frontend/src/components/gamification/__tests__/AchievementGrid.test.tsx`:

```tsx
import React from 'react'
import { render, screen } from '@testing-library/react'
import { AchievementGrid } from '../AchievementGrid'
import type { AchievementRecord } from '@/types/gamification.types'

const achievements: AchievementRecord[] = [
  { id: '1', key: 'first_blood', name: 'First Blood', description: 'desc', icon: '⚔️', track: 'FITNESS', earned: true, earnedAt: '2026-01-01' },
  { id: '2', key: 'getting_started', name: 'Getting Started', description: 'desc', icon: '🚀', track: 'PRODUCTIVITY', earned: false, earnedAt: null },
]

describe('AchievementGrid', () => {
  it('shows earned achievement name', () => {
    render(<AchievementGrid achievements={achievements} />)
    expect(screen.getByText('First Blood')).toBeInTheDocument()
  })

  it('shows ??? for locked achievements', () => {
    render(<AchievementGrid achievements={achievements} />)
    expect(screen.getByText('???')).toBeInTheDocument()
  })

  it('shows earned/total count', () => {
    render(<AchievementGrid achievements={achievements} />)
    expect(screen.getByText(/1\/2/)).toBeInTheDocument()
  })
})
```

- [ ] **Step 4: Run AchievementGrid tests**

```bash
cd frontend && npm test -- --testPathPattern="AchievementGrid"
```

Expected: PASS

- [ ] **Step 5: Create GamificationWidget tests**

Create `frontend/src/components/gamification/__tests__/GamificationWidget.test.tsx`:

```tsx
import React from 'react'
import { render, screen } from '@testing-library/react'
import { GamificationWidget } from '../GamificationWidget'
import * as useGamificationHook from '@/hooks/useGamification'

const mockProfile = {
  levels: {
    fitness: { totalXP: 300, level: 3, class: 'Knight', current: 300, next: 700 },
    productivity: { totalXP: 100, level: 2, class: 'Squire', current: 100, next: 300 },
  },
  dominantClass: 'Knight',
  dominantLevel: 3,
  totalXP: 400,
  achievements: [],
  recentXP: [],
}

jest.mock('next/link', () => ({ children, href }: any) => <a href={href}>{children}</a>)

describe('GamificationWidget', () => {
  beforeEach(() => {
    jest.spyOn(useGamificationHook, 'useProfile').mockReturnValue({
      data: mockProfile,
      isLoading: false,
    } as any)
  })

  it('shows level and class', () => {
    render(<GamificationWidget />)
    expect(screen.getByText(/Level 3/i)).toBeInTheDocument()
    expect(screen.getByText(/Knight/i)).toBeInTheDocument()
  })

  it('shows today XP as 0 when no recent XP', () => {
    render(<GamificationWidget />)
    expect(screen.getByText(/\+0 XP today/i)).toBeInTheDocument()
  })

  it('renders loading skeleton when isLoading', () => {
    jest.spyOn(useGamificationHook, 'useProfile').mockReturnValue({ data: undefined, isLoading: true } as any)
    const { container } = render(<GamificationWidget />)
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
  })
})
```

- [ ] **Step 6: Run GamificationWidget tests**

```bash
cd frontend && npm test -- --testPathPattern="GamificationWidget"
```

Expected: PASS

- [ ] **Step 7: Run all frontend tests**

```bash
cd frontend && npm test
```

Expected: PASS, no regressions

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/gamification/__tests__/
git commit -m "test(gamification): add component tests for XPTrackCard, AchievementGrid, GamificationWidget"
```

---

## Verification

After all tasks complete:

1. **TypeScript:** `cd backend && npx tsc --noEmit` — zero errors
2. **TypeScript:** `cd frontend && npx tsc --noEmit` — zero errors
3. **Backend tests:** `cd backend && npm test` — all pass
4. **Frontend tests:** `cd frontend && npm test` — all pass
5. **Seed achievements:** `cd backend && npx prisma db seed` — 18 achievements seeded
6. **Manual walkthrough:**
   - Complete a task → verify XP toast appears
   - Create a recurring habit goal with "Fitness goal" toggle on → complete its task → verify XP toast shows FITNESS XP
   - Visit `/profile` → verify both XP track cards render with progress bars
   - Visit `/profile` → verify 18 achievements displayed (all locked initially)
   - Complete a non-recurring goal → verify WEEKLY_GOAL XP awarded
   - Check Dashboard → verify GamificationWidget appears between Progress and Habits sections
   - Check Sidebar/BottomNav → verify Profile (Trophy icon) link appears

