# Gym Gamification Design Spec

## Overview

Add a full gamification layer to the Planner App — XP points, RPG-style levels, achievements, and a weekly "vs your past self" comparison. Two independent XP tracks: **Fitness** (gym and fitness-tagged goals) and **Productivity** (everything else). A new `/profile` page surfaces all gamification state. A compact widget lives on the Dashboard. The data model is leaderboard-ready for the future multi-user collaboration feature.

---

## Goals

- Make habit consistency intrinsically rewarding through visible progress
- Distinguish gym/fitness effort from general productivity
- Give users a sense of long-term character progression (RPG classes)
- Show weekly self-comparison so users see improvement over time
- Lay groundwork for cross-user leaderboards without implementing them yet

---

## Data Model

### New Prisma models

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

model XPLog {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  track     XPTrack
  amount    Int
  reason    XPReason
  metadata  Json?    // e.g. { goalId, streakLength, habitTitle }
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
  icon        String  // emoji
  track       String  @default("ANY") // "FITNESS" | "PRODUCTIVITY" | "ANY"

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

### Goal model change

Add `track` field to `Goal`:

```prisma
enum GoalTrack {
  FITNESS
  PRODUCTIVITY
}

model Goal {
  // ... existing fields ...
  track GoalTrack @default(PRODUCTIVITY)
}
```

### User model additions

```prisma
model User {
  // ... existing fields ...
  xpLogs          XPLog[]
  userLevels      UserLevel[]
  userAchievements UserAchievement[]
}
```

---

## XP Earning Rules

| Action | Track | XP |
|---|---|---|
| Complete any task linked to a goal with `track: FITNESS` | FITNESS | +15 |
| Complete any other task (no goal, or goal with `track: PRODUCTIVITY`) | PRODUCTIVITY | +10 |
| 7-day overall streak milestone | Both (split 50/50) | +50 total |
| 30-day overall streak milestone | Both (split 50/50) | +150 total |
| Perfect day (all tasks completed) | PRODUCTIVITY | +25 |
| Weekly goal completed | PRODUCTIVITY | +75 |

**Track determination:** A task's XP track is derived from its linked goal's `track` field. If the task has no linked goal, it defaults to PRODUCTIVITY. This applies to both habit tasks and one-off goal tasks.

**Streak milestones** refer to the existing overall user streak (`currentStreak` in the `Streak` model). When `handleTaskCompletion` produces a `newStreak` of exactly 7 or 30, `awardXP` is called twice (once for each track). Split: 25 FITNESS + 25 PRODUCTIVITY (7-day) and 75 + 75 (30-day).

**Perfect day definition:** All non-cancelled tasks for the user on that UTC calendar day reach DONE status by 23:55 UTC (when the cron fires). Time zone handling is out of scope — all users are evaluated on UTC day boundaries.

---

## Level System

Same thresholds apply to both tracks independently.

| Level | Class | Cumulative XP |
|---|---|---|
| 1 | Peasant | 0 |
| 2 | Squire | 100 |
| 3 | Knight | 300 |
| 4 | Warrior | 700 |
| 5 | Champion | 1,500 |
| 6 | Hero | 3,000 |
| 7 | Titan | 6,000 |
| 8 | God | 10,000 |

Level is derived deterministically from `totalXP` in `UserLevel`. It is also stored as `level` for efficient querying. On every XP award, recalculate and update if changed. Emit a level-up notification when level increases.

---

## Achievement Catalog (18 achievements)

Seeded via `prisma/seed.ts` on deploy.

### Fitness (6)

| Key | Name | Icon | Trigger |
|---|---|---|---|
| `first_blood` | First Blood | ⚔️ | First fitness habit completed |
| `iron_will` | Iron Will | 💪 | 30 fitness sessions completed |
| `never_skip_monday` | Never Skip Monday | 📅 | At least one FITNESS-track habit task reaches DONE on every Monday for 4 consecutive weeks |
| `century_lifts` | Century Lifts | 🏋️ | 100 fitness sessions completed |
| `month_of_steel` | Month of Steel | 🦾 | 30-day gym streak |
| `fitness_god` | Godlike | 👑 | Reach Fitness God (level 8) |

### Productivity (6)

| Key | Name | Icon | Trigger |
|---|---|---|---|
| `getting_started` | Getting Started | 🚀 | First task completed |
| `century_club` | Century Club | 💯 | 100 tasks completed |
| `perfect_week` | Perfect Week | ⭐ | 7 consecutive perfect days |
| `weekly_crusher` | Weekly Crusher | 🎯 | Complete 5 weekly goals |
| `unstoppable` | Unstoppable | ⚡ | 50-day overall streak |
| `productivity_god` | Productivity God | 🧠 | Reach Productivity God (level 8) |

### Any track (6)

| Key | Name | Icon | Trigger |
|---|---|---|---|
| `week_warrior` | Week Warrior | 🔥 | 7-day streak |
| `month_strong` | Month Strong | 🏆 | 30-day streak |
| `rise_knight` | Rise of the Knight | 🛡️ | Reach Knight (level 3) on any track |
| `rise_champion` | Rise of the Champion | ⚔️ | Reach Champion (level 5) on any track |
| `titan_rises` | Titan Rises | 🌟 | Reach Titan (level 7) on any track |
| `the_one` | The One | 🔱 | Reach God (level 8) on both tracks |

---

## Backend Architecture

### New module: `backend/src/modules/gamification/`

**`gamification.service.ts`**
- `awardXP(userId, track, amount, reason, metadata?)` — creates XPLog, updates UserLevel (lazy-init if missing), checks level up, checks achievements, returns `{ newXP, leveledUp, newLevel, newAchievements }`
- `checkAchievements(userId)` — evaluates all un-earned achievements against current stats; awards any newly met ones
- `getProfile(userId)` — returns both UserLevel rows, recent XPLog entries, all UserAchievements
- `getWeeklyComparison(userId)` — aggregates XPLog for this week vs last week; returns XP delta, streak delta, perfect-day delta

**`gamification.router.ts`**
- `GET /api/gamification/profile` — full profile for authenticated user
- `GET /api/gamification/xp-history?limit=20` — paginated XP log

**`prisma/seed.ts`** — seeds all 18 Achievement rows (upsert by key, safe to re-run)

### Hook points (non-breaking additions)

| Existing location | Event | Action |
|---|---|---|
| `tasks.service.ts` — after status set to DONE | Task completed | `awardXP(userId, track, amount, HABIT_COMPLETE)` where track = goal's track if habit task, else PRODUCTIVITY |
| `streaks.service.ts` — after streak update | Streak hits 7 or 30 | `awardXP` x2 (FITNESS + PRODUCTIVITY) |
| `goals.service.ts` — inside `checkAndCompleteGoal` | Non-recurring goal completed | `awardXP(userId, PRODUCTIVITY, 75, WEEKLY_GOAL)` |
| `tasks.service.ts` — end of day check | All tasks done for day | `awardXP(userId, PRODUCTIVITY, 25, PERFECT_DAY)` |

**Perfect day detection:** A cron job (`/api/cron/check-perfect-days`) runs at 23:55 UTC daily. It queries users who had at least one task today and checks if all are DONE. If so, calls `awardXP`.

### Leaderboard-readiness

`XPLog` and `UserLevel` are already keyed by `userId`. When collaboration ships, `GET /api/gamification/leaderboard?spaceId=x` simply joins `UserLevel` against a future `SpaceMember` table. No schema changes required.

---

## Frontend Architecture

### New files

```
frontend/src/
  app/(app)/profile/page.tsx            — /profile page
  hooks/useGamification.ts             — useProfile(), useXPHistory()
  services/gamification.service.ts     — API calls
  types/gamification.types.ts          — TypeScript interfaces
  components/gamification/
    ProfileHero.tsx                    — avatar, class badge, level, total XP
    XPTrackCard.tsx                    — reusable track card (Fitness or Productivity)
    WeeklyComparison.tsx               — this week vs last week grid
    AchievementGrid.tsx                — earned + locked badge grid
    LevelBadge.tsx                     — small inline badge (used in nav + dashboard)
    GamificationWidget.tsx             — compact dashboard widget
```

### Profile page layout (`/profile`)

1. **ProfileHero** — avatar with class emoji, name, class title (e.g. "Champion · Level 5"), total XP
2. **XP Tracks** — two `XPTrackCard` components side by side (Fitness red/orange gradient, Productivity indigo/purple)
3. **WeeklyComparison** — 3-stat grid: XP earned this week (with % delta), streak length (delta), perfect days (delta)
4. **AchievementGrid** — 6-column grid; earned badges have coloured borders, locked ones are greyed with some showing `???` names for mystery

### Dashboard widget (`GamificationWidget`)

Compact card inserted between the streak widget and habit list:
- Left: `LevelBadge` (class emoji + "Level N")
- Centre: XP progress bar for the higher of the two tracks
- Right: today's XP earned so far ("+45 XP today")

### XP toast notifications

When `awardXP` returns a response, the frontend shows:
- Small toast for XP: *"+15 Fitness XP"*
- Larger toast for level-up: *"⬆️ Level up! You are now a Warrior"*
- Achievement toast: *"🏆 Achievement unlocked: Week Warrior!"*

Toasts use the existing shadcn `toast` / `sonner` infrastructure already in the app.

### Goal form update

Add a **"Fitness goal" toggle** to the goal creation/edit form. When enabled, sets `track: FITNESS` on the goal. Toggle only shows for recurring (habit) goals.

---

## Sidebar navigation update

Add **Profile** entry to Sidebar and BottomNav, between Analytics and Medicines:
- Icon: `Trophy` (lucide)
- Route: `/profile`

---

## Testing

### Backend
- `gamification.test.ts` — integration tests covering: XP award creates XPLog + updates UserLevel, level-up triggers correctly at each threshold, achievement checks fire correctly, weekly comparison calculation, idempotency (same day same trigger doesn't double-award)

### Frontend
- `GamificationWidget.test.tsx` — renders correct level and XP
- `AchievementGrid.test.tsx` — shows earned vs locked states correctly
- `XPTrackCard.test.tsx` — progress bar width matches XP percentage

---

## Out of Scope (for this spec)

- Cross-user leaderboards (ships with collaboration feature)
- XP decay or penalties for missing habits
- Custom badge artwork (using emoji for now)
- Social sharing of achievements
- XP multipliers or boosts
- Time zone-aware perfect day detection (all users evaluated on UTC day boundaries; a known limitation)
