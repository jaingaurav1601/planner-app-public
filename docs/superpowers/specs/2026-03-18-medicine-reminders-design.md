# Medicine Reminders Design Spec

## Goal

Add a standalone medicine reminders module to the Planner App. Users add medicines with daily dose times, the app generates dose logs each day, and sends email + in-app reminders at each scheduled time. A new `/medicines` page lets users log each dose as Taken or Skipped.

## Approach

Full-stack feature. Backend: new `Medicine` and `DoseLog` Prisma models, REST API, two Vercel Cron jobs. Frontend: new `/medicines` page with schedule view and medicine management. Email: migrate from Nodemailer to Resend, sending from `planner@verification.snapbooks.co.in`. Daily email cap of 3 per user shared across all email types (medicine + task reminders).

---

## Architecture

### Modified Files

| File | Change |
|---|---|
| `backend/prisma/schema.prisma` | Add `DoseStatus` enum, `Medicine` model, `DoseLog` model, `MEDICINE_REMINDER` to `NotificationType`, `emailSent` field to `Notification`, relations to `User` |
| `backend/src/config/env.ts` | Remove `SMTP_*` vars, add `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to Zod schema |
| `backend/src/services/email.service.ts` | Replace Nodemailer with Resend SDK; add `sendMedicineReminderEmail`; add daily email cap check |
| `backend/src/modules/notifications/notifications.service.ts` | Add `emailSent?: boolean` param to `createNotification` |
| `backend/src/modules/reminders/reminders.service.ts` | Update `processDueReminders` to pass `userId` and `emailSent: true` to updated `sendReminderEmail` / `createNotification` |
| `backend/src/modules/cron/cron.router.ts` | Add `/generate-doses` and `/notify-doses` routes |
| `backend/src/app.ts` | Mount `medicinesRouter` at `/api/medicines` |
| `backend/vercel.json` | Add two new cron entries |
| `frontend/src/components/layout/Sidebar.tsx` | Add Medicines nav entry |
| `frontend/src/components/layout/BottomNav.tsx` | Add Medicines nav entry |

### New Files

| File | Purpose |
|---|---|
| `backend/src/modules/medicines/medicines.service.ts` | CRUD for medicines, dose generation, dose logging |
| `backend/src/modules/medicines/medicines.router.ts` | Express router |
| `backend/src/modules/medicines/medicines.controller.ts` | Request handlers |
| `backend/src/modules/medicines/medicines.schema.ts` | Zod validation schemas |
| `frontend/src/app/(app)/medicines/page.tsx` | Page shell |
| `frontend/src/components/medicines/MedicineForm.tsx` | Create/edit sheet |
| `frontend/src/components/medicines/MedicineCard.tsx` | Medicine display card |
| `frontend/src/components/medicines/DoseSchedule.tsx` | Today's dose list with Take/Skip buttons |
| `frontend/src/hooks/useMedicines.ts` | React Query hooks |
| `frontend/src/services/medicines.service.ts` | API client |
| `frontend/src/types/medicine.types.ts` | TypeScript types |

---

## Backend Schema Changes

```prisma
// Add to NotificationType enum
enum NotificationType {
  TASK_REMINDER
  STREAK_AT_RISK
  GOAL_COMPLETED
  STREAK_BROKEN
  SYSTEM
  MEDICINE_REMINDER   // new
}

// New enum
enum DoseStatus {
  PENDING
  TAKEN
  SKIPPED
}

// New model
model Medicine {
  id        String    @id @default(cuid())
  userId    String
  name      String
  dosage    String?
  times     String[]  // HH:mm strings e.g. ["08:00", "20:00"], max 4
  active    Boolean   @default(true)
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  doseLogs  DoseLog[]

  @@index([userId, active])
}

// New model
model DoseLog {
  id          String     @id @default(cuid())
  medicineId  String
  userId      String
  scheduledAt DateTime   // exact UTC datetime this dose is due
  status      DoseStatus @default(PENDING)
  loggedAt    DateTime?  // when TAKEN or SKIPPED was recorded
  emailSent   Boolean    @default(false)  // whether the reminder email was sent for this dose

  medicine    Medicine   @relation(fields: [medicineId], references: [id], onDelete: Cascade)
  user        User       @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([medicineId, scheduledAt])
  @@index([userId, scheduledAt])
  @@index([emailSent, scheduledAt])
}

// Add field to Notification model
model Notification {
  // ... existing fields ...
  emailSent Boolean @default(false)  // new: whether an email was sent when this notification was created
}

// Add to User model relations
model User {
  // ... existing relations ...
  medicines  Medicine[]
  doseLogs   DoseLog[]
}
```

### Dual emailSent flag explanation

`DoseLog.emailSent` and `Notification.emailSent` serve different purposes:

- **`DoseLog.emailSent`** — used by the hourly cron as a filter. Prevents re-sending the same dose reminder email if the cron runs again after a failure. Set to `true` only on `DoseLog` records for which an email was actually dispatched.
- **`Notification.emailSent`** — used by `getEmailsSentToday()` to enforce the daily cap. Every time any email is sent to a user (medicine *or* task reminder), the resulting `Notification` record is created with `emailSent: true`. This is how the cap sees all email types in one query.

An in-app-only notification (email cap reached, or `emailNotifications: false`) gets `emailSent: false` on the `Notification` record — it does not count toward the cap.

**Migration:** `cd backend && npx prisma migrate dev --name add-medicine-reminders`

---

## Environment Variables

### `backend/src/config/env.ts` — Zod schema changes

Remove the `SMTP_*` fields and add:

```ts
RESEND_API_KEY: z.string().min(1),
RESEND_FROM_EMAIL: z.string().email().default('planner@verification.snapbooks.co.in'),
```

`RESEND_API_KEY` is required — the app crashes at startup if missing (same pattern as `JWT_ACCESS_SECRET`).

### Vercel env vars to add

| Variable | Value |
|---|---|
| `RESEND_API_KEY` | From Resend dashboard |
| `RESEND_FROM_EMAIL` | `planner@verification.snapbooks.co.in` |

### Vercel env vars to remove

`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_PORT`, `SMTP_FROM`

---

## Email Service Migration (Nodemailer → Resend)

**Install:** `cd backend && npm install resend && npm uninstall nodemailer @types/nodemailer`

### `email.service.ts` — full replacement

```ts
import { Resend } from 'resend'
import { prisma } from '../config/database'
import { logger } from '../utils/logger'
import { startOfDay, endOfDay } from 'date-fns'
import { env } from '../config/env'

const resend = new Resend(env.RESEND_API_KEY)
const FROM = env.RESEND_FROM_EMAIL
const DAILY_EMAIL_CAP = 3

/**
 * Returns the number of emails sent to a user today (UTC day).
 * Counts Notification records with emailSent=true, covering all email types.
 */
async function getEmailsSentToday(userId: string): Promise<number> {
  return prisma.notification.count({
    where: {
      userId,
      emailSent: true,
      createdAt: { gte: startOfDay(new Date()), lte: endOfDay(new Date()) },
    },
  })
}

/**
 * Sends a task reminder email.
 * Returns true if sent, false if capped or failed.
 */
export async function sendReminderEmail(
  userId: string,
  to: string,
  taskTitle: string,
  remindAt: Date
): Promise<boolean> {
  if ((await getEmailsSentToday(userId)) >= DAILY_EMAIL_CAP) return false

  const formattedTime = remindAt.toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `⏰ Reminder: ${taskTitle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #6366f1;">⏰ Task Reminder</h2>
        <p>This is a reminder for your task:</p>
        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <strong style="font-size: 18px;">${taskTitle}</strong>
        </div>
        <p style="color: #6b7280;">Scheduled for: <strong>${formattedTime}</strong></p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 14px;">Planner App — Your daily companion</p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send reminder email', error)
    return false
  }
  return true
}

/**
 * Sends a grouped medicine reminder email listing all due medicines.
 * Returns true if sent, false if capped or failed.
 */
export async function sendMedicineReminderEmail(
  userId: string,
  to: string,
  medicines: Array<{ name: string; dosage: string | null }>
): Promise<boolean> {
  if ((await getEmailsSentToday(userId)) >= DAILY_EMAIL_CAP) return false

  const lines = medicines
    .map((m) => `<li><strong>${m.name}</strong>${m.dosage ? ` — ${m.dosage}` : ''}</li>`)
    .join('')

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: `💊 Medicine Reminder`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #6366f1;">💊 Time to take your medicine</h2>
        <p>The following doses are due now:</p>
        <ul style="background: #f3f4f6; padding: 16px 16px 16px 32px; border-radius: 8px; margin: 16px 0;">
          ${lines}
        </ul>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 14px;">Planner App — Your daily companion</p>
      </div>
    `,
  })

  if (error) {
    logger.error('email', 'Failed to send medicine reminder email', error)
    return false
  }
  return true
}
```

### Update `createNotification` signature

In `notifications.service.ts`, extend the function to accept an optional `emailSent` flag:

```ts
export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  taskId?: string,
  emailSent?: boolean   // new optional param
) {
  return prisma.notification.create({
    data: { userId, type, title, body, taskId, emailSent: emailSent ?? false },
    select: { id: true, type: true, title: true, body: true, read: true, createdAt: true },
  })
}
```

### Update `processDueReminders` in `reminders.service.ts`

The existing call site must be updated to:
1. Pass `userId` as first arg to `sendReminderEmail`
2. Pass `emailSent: emailSent` to `createNotification`

```ts
// In processDueReminders(), replace the send + notify block with:
const emailSent = await sendReminderEmail(
  reminder.userId,        // new first arg
  reminder.user.email,
  reminder.task.title,
  reminder.remindAt
)
await createNotification(
  reminder.userId,
  'TASK_REMINDER',
  'Task Reminder',
  reminder.task.title,
  reminder.taskId,
  emailSent               // new: marks whether email was actually sent
)
```

This ensures task reminder emails count toward the daily cap.

---

## API Endpoints

All routes protected by `authMiddleware`. Mount at `/api/medicines` in `app.ts`.

**Route registration order matters:** In `medicines.router.ts`, register `/doses/today` and `/doses/:id` **before** `/:id` — otherwise Express matches `doses` as the `:id` parameter and the static routes are never reached.

### Medicines CRUD

| Method | Path | Body | Response |
|---|---|---|---|
| `GET` | `/api/medicines` | — | `{ medicines: Medicine[] }` |
| `POST` | `/api/medicines` | `{ name, dosage?, times }` | `{ medicine: Medicine }` |
| `PATCH` | `/api/medicines/:id` | `{ name?, dosage?, times?, active? }` | `{ medicine: Medicine }` |
| `DELETE` | `/api/medicines/:id` | — | `204` |

### Dose Logs

| Method | Path | Body / Query | Response |
|---|---|---|---|
| `GET` | `/api/medicines/doses/today` | — | `{ doses: DoseLogItem[] }` |
| `PATCH` | `/api/medicines/doses/:id` | `{ status: 'TAKEN' \| 'SKIPPED' }` | `{ dose: DoseLogItem }` |
| `GET` | `/api/medicines/:id/history` | `?days=30` | `{ logs: DoseLogItem[] }` |

`PATCH /api/medicines/doses/:id` also sets `loggedAt = now()`.

**"Today" definition:** `GET /api/medicines/doses/today` returns doses with `scheduledAt` between `startOfDay(new Date())` and `endOfDay(new Date())` in **UTC**. Because dose generation converts user local times to UTC at cron runtime, this is consistent — a user's "08:00 local" is stored as its UTC equivalent, and the endpoint retrieves whatever was generated for that UTC day.

### DoseLogItem shape

```ts
{
  id: string
  medicineId: string
  medicineName: string
  dosage: string | null
  scheduledAt: string   // ISO UTC
  status: 'PENDING' | 'TAKEN' | 'SKIPPED'
  loggedAt: string | null
}
```

### Zod Schemas (`medicines.schema.ts`)

```ts
export const createMedicineSchema = z.object({
  name: z.string().min(1).max(100),
  dosage: z.string().max(50).optional(),
  times: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(4),
})

export const updateMedicineSchema = createMedicineSchema.partial().extend({
  active: z.boolean().optional(),
})

export const logDoseSchema = z.object({
  status: z.enum(['TAKEN', 'SKIPPED']),
})
```

---

## Cron Jobs

### Dependencies

**Install:** `cd backend && npm install date-fns-tz`

Use `date-fns-tz` v3 (current major). The relevant function is `fromZonedTime` (renamed from `zonedTimeToUtc` in v2).

### 1. Daily Dose Generation — `POST /api/cron/medicines/generate`

**Schedule:** `1 0 * * *` (00:01 UTC daily — runs 4 minutes *before* the streaks cron at 00:05; the two jobs are independent)

**Logic:**

```ts
import { fromZonedTime, format } from 'date-fns-tz'

async function generateDailyDoses() {
  const medicines = await prisma.medicine.findMany({
    where: { active: true },
    include: { user: { select: { id: true, timezone: true } } },
  })

  for (const medicine of medicines) {
    const tz = medicine.user.timezone || 'UTC'   // fallback if null/empty
    const todayInTz = format(new Date(), 'yyyy-MM-dd', { timeZone: tz })  // "2026-03-18"

    for (const time of medicine.times) {
      // Construct local datetime string, then convert to UTC
      const localDateTimeStr = `${todayInTz} ${time}:00`   // "2026-03-18 08:00:00"
      const scheduledAt = fromZonedTime(localDateTimeStr, tz)  // UTC Date object

      await prisma.doseLog.upsert({
        where: { medicineId_scheduledAt: { medicineId: medicine.id, scheduledAt } },
        update: {},   // no-op if already exists (safe to run twice)
        create: {
          medicineId: medicine.id,
          userId: medicine.userId,
          scheduledAt,
          status: 'PENDING',
        },
      })
    }
  }
}
```

**Idempotency:** The `@@unique([medicineId, scheduledAt])` constraint means running this cron twice is harmless — the `upsert` with empty `update` is a no-op for existing records.

### 2. Hourly Dose Notifier — `POST /api/cron/medicines/notify`

**Schedule:** `0 * * * *` (every hour on the hour)

**Timing note:** This cron fires at the top of each hour. A user with a dose at 08:15 (local) gets their reminder email at 09:00 UTC (up to 45 minutes late). This is an acceptable trade-off for v1 — document it in release notes. The dose log is still generated at 00:01 and the in-app notification appears as soon as the user opens the app.

**Logic:**

```ts
async function notifyDueDoses() {
  const dueDoses = await prisma.doseLog.findMany({
    where: {
      scheduledAt: { lte: new Date() },
      status: 'PENDING',
      emailSent: false,
    },
    include: {
      medicine: { select: { name: true, dosage: true } },
      user: { select: { id: true, email: true, emailNotifications: true } },
    },
  })

  // Group by userId
  const byUser = new Map<string, typeof dueDoses>()
  for (const dose of dueDoses) {
    if (!byUser.has(dose.userId)) byUser.set(dose.userId, [])
    byUser.get(dose.userId)!.push(dose)
  }

  for (const [userId, doses] of byUser) {
    const user = doses[0].user
    const medicines = doses.map((d) => ({ name: d.medicine.name, dosage: d.medicine.dosage }))
    const doseIds = doses.map((d) => d.id)

    let emailSent = false
    if (user.emailNotifications) {
      emailSent = await sendMedicineReminderEmail(userId, user.email, medicines)
    }

    if (emailSent) {
      // Mark all affected dose logs as emailed
      await prisma.doseLog.updateMany({ where: { id: { in: doseIds } }, data: { emailSent: true } })
    }

    // Always create in-app notification (regardless of email outcome)
    const names = medicines.map((m) => m.name).join(', ')
    await createNotification(
      userId,
      'MEDICINE_REMINDER',
      'Medicine Reminder',
      `Time to take: ${names}`,
      undefined,
      emailSent   // emailSent=true counts toward daily cap; false does not
    )
  }
}
```

### `cron.router.ts` additions

```ts
cronRouter.post('/medicines/generate', async (req, res) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await generateDailyDoses()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error generating daily doses', err)
    res.status(500).json({ error: 'Failed' })
  }
})

cronRouter.post('/medicines/notify', async (req, res) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await notifyDueDoses()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error notifying due doses', err)
    res.status(500).json({ error: 'Failed' })
  }
})
```

### `vercel.json` additions

```json
{
  "path": "/api/cron/medicines/generate",
  "schedule": "1 0 * * *"
},
{
  "path": "/api/cron/medicines/notify",
  "schedule": "0 * * * *"
}
```

---

## Frontend

### Page: `/medicines`

```
┌─────────────────────────────────────────────────────┐
│  Medicines                          + Add Medicine   │
├─────────────────────────────────────────────────────┤
│  Today's Schedule                                    │
│  08:00  Metformin 500mg        [Take] [Skip]         │
│  08:00  Vitamin D              [Take] [Skip]         │
│  20:00  Metformin 500mg  ✓ Taken  logged 12:01 PM   │
│                                                      │
│  My Medicines                                        │
│  ┌──────────────────┐  ┌──────────────────┐         │
│  │ Metformin 500mg  │  │ Vitamin D        │         │
│  │ 8:00 AM, 8:00 PM │  │ 8:00 AM          │         │
│  │ [Edit] [Delete]  │  │ [Edit] [Delete]  │         │
│  └──────────────────┘  └──────────────────┘         │
└─────────────────────────────────────────────────────┘
```

### Component Contracts

**`DoseSchedule`**
```tsx
interface DoseScheduleProps {
  doses: DoseLogItem[]
  isLoading: boolean
}
```
Groups doses by `scheduledAt` time slot (formatted to local time). TAKEN doses show a checkmark + `loggedAt` formatted time. SKIPPED doses are muted with strikethrough. PENDING doses show Take / Skip buttons. Optimistic update on click: immediately flip `status` and set `loggedAt` to `new Date().toISOString()` in cache; rollback on error; invalidate on settled.

**`MedicineCard`**
```tsx
interface MedicineCardProps {
  medicine: Medicine
  onEdit: (medicine: Medicine) => void
  onDelete: (id: string) => void
}
```
Shows name, dosage, times formatted as "8:00 AM, 8:00 PM". Edit opens `MedicineForm` sheet pre-filled. Delete calls `useDeleteMedicine` with confirmation.

**`MedicineForm`**
```tsx
interface MedicineFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  medicine?: Medicine   // undefined = create, defined = edit
}
```
Fields: name (text input), dosage (text input, optional label "e.g. 500mg"), times (1–4 time inputs). Use native `<input type="time">` — consistent with the dark theme via Tailwind styling; no third-party time picker needed. "Add time" button appends a new time input up to 4 max. "Remove" button appears when more than 1 time is present.

### Hooks (`useMedicines.ts`)

```ts
export function useMedicines()           // GET /api/medicines, key: ['medicines']
export function useCreateMedicine()      // POST — invalidates ['medicines']
export function useUpdateMedicine()      // PATCH — invalidates ['medicines']
export function useDeleteMedicine()      // DELETE — invalidates ['medicines']
export function useTodayDoses()          // GET /api/medicines/doses/today, key: ['doses', 'today']
export function useLogDose()             // PATCH — optimistic update on ['doses', 'today']
```

`useLogDose` optimistic update: set `status` to new value and `loggedAt` to `new Date().toISOString()` on the matching dose in the `['doses', 'today']` cache; rollback via `prevEntries` on error; invalidate on settled. Same pattern as `useUpdateTask`.

### Types (`medicine.types.ts`)

```ts
export interface Medicine {
  id: string
  name: string
  dosage: string | null
  times: string[]      // HH:mm
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface DoseLogItem {
  id: string
  medicineId: string
  medicineName: string
  dosage: string | null
  scheduledAt: string
  status: 'PENDING' | 'TAKEN' | 'SKIPPED'
  loggedAt: string | null
}

export interface CreateMedicineInput {
  name: string
  dosage?: string
  times: string[]
}

export interface UpdateMedicineInput {
  name?: string
  dosage?: string | null
  times?: string[]
  active?: boolean
}
```

### Nav

Add to both `Sidebar.tsx` and `BottomNav.tsx`:
- Label: **Medicines**
- Icon: `Pill` from `lucide-react`
- Route: `/medicines`

---

## Data Flow

```
Vercel Cron 00:01 UTC
  → POST /api/cron/medicines/generate
  → For each active medicine × each time slot:
      fromZonedTime("2026-03-18 08:00:00", userTz) → UTC scheduledAt
      upsert DoseLog (PENDING, emailSent=false)

Vercel Cron top of each hour
  → POST /api/cron/medicines/notify
  → Find PENDING doses with scheduledAt <= now AND emailSent=false
  → Group by userId
  → If user.emailNotifications AND daily cap < 3:
      sendMedicineReminderEmail → emailSent=true on DoseLog records
  → createNotification(MEDICINE_REMINDER, emailSent=<result>)
  → User sees bell badge (polling every 30s)

User opens /medicines
  → useTodayDoses() → GET /api/medicines/doses/today
  → DoseSchedule renders grouped by time slot
  → Clicks Take → PATCH /api/medicines/doses/:id { status: TAKEN }
  → Optimistic: status=TAKEN, loggedAt=now in cache
  → Backend: update DoseLog, set loggedAt=now()
```

---

## Dependencies

| Package | Where | Change |
|---|---|---|
| `resend` | backend | Add |
| `date-fns-tz` | backend | Add |
| `nodemailer` | backend | Remove |
| `@types/nodemailer` | backend | Remove |

---

## Out of Scope

- Browser push notifications
- Dose snooze / reschedule
- Refill tracking
- Drug interaction warnings
- Compliance streaks or gamification
- Per-medicine notification preferences
- Sub-hour cron precision (first version has up to 59-minute email delay for non-hour-aligned times)

## Known Limitations

**Email cap race condition:** `getEmailsSentToday` is a read-then-write; two concurrent cron invocations could both read count=2 and both send, pushing a user to 4 emails. Vercel Cron invokes each schedule once, making this unlikely in practice. Acceptable for v1 — no mitigation needed now.

**One in-app notification per cron run per user:** The hourly cron creates a single `MEDICINE_REMINDER` notification grouping all due medicines (e.g., "Time to take: Metformin, Vitamin D"). It does not create one notification per dose. The bell badge increments by 1 per cron run, not per dose. This is intentional — avoids notification spam.

---

## Pre-existing Gap (noted, not in scope)

`processDueReminders()` in `reminders.service.ts` exists but has no cron endpoint registered in `vercel.json`. Task reminder emails are not currently being delivered in production. This spec updates `processDueReminders` to use Resend (fixing the email delivery), but adding the cron schedule entry for `/api/cron/reminders` is a separate bug fix tracked outside this spec.

---

## Testing

- `cd backend && npx prisma migrate dev` — migration applies cleanly, zero errors
- `cd backend && npm install resend date-fns-tz && npm uninstall nodemailer @types/nodemailer`
- `cd backend && npx tsc --noEmit` — zero type errors
- `cd backend && npm test` — zero regressions
- `cd frontend && npx tsc --noEmit` — zero type errors
- `cd frontend && npm test` — zero regressions
- Manual: Add a medicine with two times → appears in My Medicines
- Manual: `/medicines` shows Today's Schedule with PENDING doses
- Manual: Click Take → dose shows ✓ Taken; refresh → persists
- Manual: Click Skip → dose shows Skipped; refresh → persists
- Manual: Trigger `/api/cron/medicines/notify` manually (dev: no CRON_SECRET check) → email arrives at registered address + bell shows notification
- Manual: Add 4th time slot → allowed; attempt 5th → blocked by form max
- Manual: Delete medicine → doses disappear from today's schedule (cascade)
