# Medicine Reminders Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a standalone medicine reminders module — users track daily medicines, log doses, and receive email + in-app reminders at scheduled times.

**Architecture:** Backend-first: Prisma schema → email service migration (Nodemailer → Resend) → medicines REST API → two cron jobs. Frontend: types + hooks + service → components → page → nav. All backend tasks include integration tests following existing `supertest` + real-DB pattern.

**Tech Stack:** Prisma, Resend SDK, date-fns-tz, Express, Next.js 16, TanStack Query, shadcn/ui, lucide-react

**Spec:** `docs/superpowers/specs/2026-03-18-medicine-reminders-design.md`

---

## File Structure

### Backend — New Files
| File | Responsibility |
|---|---|
| `backend/src/modules/medicines/medicines.schema.ts` | Zod validation for create/update medicine + log dose |
| `backend/src/modules/medicines/medicines.service.ts` | CRUD, dose generation, dose logging, today's doses |
| `backend/src/modules/medicines/medicines.controller.ts` | HTTP handlers (thin, delegates to service) |
| `backend/src/modules/medicines/medicines.router.ts` | Express router with auth + validation middleware |
| `backend/src/modules/medicines/medicines.test.ts` | Integration tests (supertest + real DB) |

### Backend — Modified Files
| File | Change |
|---|---|
| `backend/prisma/schema.prisma` | Add DoseStatus enum, Medicine, DoseLog models; MEDICINE_REMINDER to NotificationType; emailSent to Notification; Medicine/DoseLog relations to User |
| `backend/src/config/env.ts` | Remove SMTP_* fields; add RESEND_API_KEY (required), RESEND_FROM_EMAIL (default) |
| `backend/src/services/email.service.ts` | Full rewrite: Resend SDK, sendReminderEmail (updated signature), sendMedicineReminderEmail, getEmailsSentToday |
| `backend/src/modules/notifications/notifications.service.ts` | Add optional emailSent param to createNotification |
| `backend/src/modules/reminders/reminders.service.ts` | Update processDueReminders: new sendReminderEmail signature + pass emailSent to createNotification |
| `backend/src/app.ts` | Mount medicinesRouter at /api/medicines |
| `backend/src/modules/cron/cron.router.ts` | Add /medicines/generate and /medicines/notify routes |
| `backend/vercel.json` | Add two new cron schedule entries |

### Frontend — New Files
| File | Responsibility |
|---|---|
| `frontend/src/types/medicine.types.ts` | Medicine, DoseLogItem, CreateMedicineInput, UpdateMedicineInput |
| `frontend/src/services/medicines.service.ts` | API client (axios wrapper) |
| `frontend/src/hooks/useMedicines.ts` | All React Query hooks |
| `frontend/src/components/medicines/DoseSchedule.tsx` | Today's dose list with Take/Skip optimistic UI |
| `frontend/src/components/medicines/MedicineCard.tsx` | Single medicine display with edit/delete |
| `frontend/src/components/medicines/MedicineForm.tsx` | Create/edit sheet with time pickers |
| `frontend/src/app/(app)/medicines/page.tsx` | Page shell: fetches data, renders DoseSchedule + medicine grid |
| `frontend/src/components/medicines/__tests__/DoseSchedule.test.tsx` | Component tests |
| `frontend/src/components/medicines/__tests__/MedicineCard.test.tsx` | Component tests |

### Frontend — Modified Files
| File | Change |
|---|---|
| `frontend/src/components/layout/Sidebar.tsx` | Add Medicines nav entry |
| `frontend/src/components/layout/BottomNav.tsx` | Add Medicines nav entry |
| `frontend/src/components/layout/__tests__/BottomNav.test.tsx` | Update to expect 6 nav tabs |

---

## Task 1: Prisma Schema Migration

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add DoseStatus enum and update NotificationType**

In `backend/prisma/schema.prisma`, add `MEDICINE_REMINDER` to the `NotificationType` enum and add the new `DoseStatus` enum after `GoalStatus`:

```prisma
enum NotificationType {
  TASK_REMINDER
  STREAK_AT_RISK
  GOAL_COMPLETED
  STREAK_BROKEN
  SYSTEM
  MEDICINE_REMINDER
}

enum DoseStatus {
  PENDING
  TAKEN
  SKIPPED
}
```

- [ ] **Step 2: Add emailSent field to Notification model**

In the `Notification` model, add after `taskId String?`:

```prisma
emailSent Boolean @default(false)
```

- [ ] **Step 3: Add Medicine and DoseLog models**

Add these two models at the end of the schema, before any closing brace:

```prisma
model Medicine {
  id        String    @id @default(cuid())
  userId    String
  name      String
  dosage    String?
  times     String[]
  active    Boolean   @default(true)
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  doseLogs  DoseLog[]

  @@index([userId, active])
}

model DoseLog {
  id          String     @id @default(cuid())
  medicineId  String
  userId      String
  scheduledAt DateTime
  status      DoseStatus @default(PENDING)
  loggedAt    DateTime?
  emailSent   Boolean    @default(false)

  medicine    Medicine   @relation(fields: [medicineId], references: [id], onDelete: Cascade)
  user        User       @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([medicineId, scheduledAt])
  @@index([userId, scheduledAt])
  @@index([emailSent, scheduledAt])
}
```

- [ ] **Step 4: Add relations to User model**

In the `User` model, add after `habitLogs HabitLog[]`:

```prisma
medicines  Medicine[]
doseLogs   DoseLog[]
```

- [ ] **Step 5: Run migration**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx prisma migrate dev --name add-medicine-reminders
```

Expected: Migration applied successfully, Prisma Client regenerated.

- [ ] **Step 6: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 7: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/prisma/schema.prisma backend/prisma/migrations && git commit -m "feat(medicines): add Medicine, DoseLog schema + MEDICINE_REMINDER notification type"
```

---

## Task 2: Update env.ts — Replace SMTP with Resend

**Files:**
- Modify: `backend/src/config/env.ts`

- [ ] **Step 1: Replace SMTP vars with Resend vars**

In `backend/src/config/env.ts`, remove these lines:
```ts
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
```

Add in their place:
```ts
  RESEND_API_KEY: z.string().min(1),
  RESEND_FROM_EMAIL: z.string().email().default('planner@verification.snapbooks.co.in'),
```

- [ ] **Step 2: Add env var to Vercel (manual step)**

In the Vercel dashboard for the backend project, add:
- `RESEND_API_KEY` = (from Resend dashboard — rotate the key that was shared)
- `RESEND_FROM_EMAIL` = `planner@verification.snapbooks.co.in`

Also add to `backend/.env` for local dev:
```
RESEND_API_KEY=re_<your_new_key>
RESEND_FROM_EMAIL=planner@verification.snapbooks.co.in
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors (some may appear from email.service.ts which still imports nodemailer — fix in Task 3)

- [ ] **Step 4: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/config/env.ts && git commit -m "feat(medicines): replace SMTP env vars with Resend config"
```

---

## Task 3: Rewrite Email Service (Nodemailer → Resend)

**Files:**
- Modify: `backend/src/services/email.service.ts`

- [ ] **Step 1: Install Resend and date-fns-tz, remove nodemailer**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm install resend date-fns-tz && npm uninstall nodemailer @types/nodemailer
```

- [ ] **Step 2: Rewrite email.service.ts**

Replace the entire content of `backend/src/services/email.service.ts`:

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
 * Returns the count of emails sent to a user today (UTC day boundary).
 * Counts Notification records with emailSent=true — covers all email types (task + medicine).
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
 * Sends a task reminder email via Resend.
 * @param userId - Used to check daily email cap
 * @param to - Recipient email address
 * @param taskTitle - Task title to display
 * @param remindAt - Scheduled reminder time
 * @returns true if email was sent, false if capped or failed
 */
export async function sendReminderEmail(
  userId: string,
  to: string,
  taskTitle: string,
  remindAt: Date
): Promise<boolean> {
  if ((await getEmailsSentToday(userId)) >= DAILY_EMAIL_CAP) return false

  const formattedTime = remindAt.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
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
 * @param userId - Used to check daily email cap
 * @param to - Recipient email address
 * @param medicines - Array of due medicines to list
 * @returns true if email was sent, false if capped or failed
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

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors (reminders.service.ts will error because sendReminderEmail signature changed — fix in Task 4)

- [ ] **Step 4: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/services/email.service.ts backend/package.json backend/package-lock.json && git commit -m "feat(medicines): replace Nodemailer with Resend, add sendMedicineReminderEmail"
```

---

## Task 4: Update createNotification + processDueReminders

**Files:**
- Modify: `backend/src/modules/notifications/notifications.service.ts`
- Modify: `backend/src/modules/reminders/reminders.service.ts`

- [ ] **Step 1: Add emailSent param to createNotification**

In `backend/src/modules/notifications/notifications.service.ts`, update the `createNotification` function signature and body:

Change:
```ts
export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  taskId?: string
) {
  return prisma.notification.create({
    data: { userId, type, title, body, taskId },
```

To:
```ts
export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  taskId?: string,
  emailSent?: boolean
) {
  return prisma.notification.create({
    data: { userId, type, title, body, taskId, emailSent: emailSent ?? false },
```

- [ ] **Step 2: Update processDueReminders to use new signatures**

In `backend/src/modules/reminders/reminders.service.ts`:

First, update the user select to include `id`:
```ts
// Change line 76:
user: { select: { email: true, name: true } },
// To:
user: { select: { id: true, email: true, name: true } },
```

Then update the send + notify block inside the for loop (lines 82–96):
```ts
// Replace:
await sendReminderEmail(reminder.user.email, reminder.task.title, reminder.remindAt)

await prisma.reminder.update({
  where: { id: reminder.id },
  data: { sent: true, sentAt: new Date() },
})

await createNotification(
  reminder.userId,
  'TASK_REMINDER',
  `Reminder: ${reminder.task.title}`,
  `Your task "${reminder.task.title}" reminder has been sent.`,
  reminder.taskId
)

// With:
const emailSent = await sendReminderEmail(
  reminder.userId,
  reminder.user.email,
  reminder.task.title,
  reminder.remindAt
)

await prisma.reminder.update({
  where: { id: reminder.id },
  data: { sent: true, sentAt: new Date() },
})

await createNotification(
  reminder.userId,
  'TASK_REMINDER',
  `Reminder: ${reminder.task.title}`,
  `Your task "${reminder.task.title}" reminder has been sent.`,
  reminder.taskId,
  emailSent
)
```

- [ ] **Step 3: Verify TypeScript compiles with 0 errors**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 4: Run existing tests to verify no regressions**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test
```

Expected: All existing tests pass

- [ ] **Step 5: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/notifications/notifications.service.ts backend/src/modules/reminders/reminders.service.ts && git commit -m "feat(medicines): update createNotification + processDueReminders for Resend + email cap"
```

---

## Task 5: Medicines Backend Module

**Files:**
- Create: `backend/src/modules/medicines/medicines.schema.ts`
- Create: `backend/src/modules/medicines/medicines.service.ts`
- Create: `backend/src/modules/medicines/medicines.controller.ts`
- Create: `backend/src/modules/medicines/medicines.router.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Create medicines.schema.ts**

Create `backend/src/modules/medicines/medicines.schema.ts`:

```ts
import { z } from 'zod'

export const createMedicineSchema = z.object({
  name: z.string().min(1).max(100),
  dosage: z.string().max(50).optional(),
  times: z
    .array(z.string().regex(/^\d{2}:\d{2}$/, 'Time must be in HH:mm format'))
    .min(1, 'At least one time is required')
    .max(4, 'Maximum 4 dose times allowed'),
})

export const updateMedicineSchema = createMedicineSchema.partial().extend({
  active: z.boolean().optional(),
})

export const logDoseSchema = z.object({
  status: z.enum(['TAKEN', 'SKIPPED']),
})

export const historyQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional().default(30),
})
```

- [ ] **Step 2: Create medicines.service.ts**

Create `backend/src/modules/medicines/medicines.service.ts`:

```ts
import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { startOfDay, endOfDay } from 'date-fns'
import { fromZonedTime, format } from 'date-fns-tz'  // use date-fns-tz format for timezone-aware formatting
import { DoseStatus } from '@prisma/client'

const MEDICINE_SELECT = {
  id: true,
  name: true,
  dosage: true,
  times: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} as const

const DOSE_LOG_SELECT = {
  id: true,
  medicineId: true,
  scheduledAt: true,
  status: true,
  loggedAt: true,
  medicine: { select: { name: true, dosage: true } },
} as const

/**
 * Returns all medicines for a user.
 */
export async function getMedicines(userId: string) {
  return prisma.medicine.findMany({
    where: { userId },
    select: MEDICINE_SELECT,
    orderBy: { createdAt: 'asc' },
  })
}

/**
 * Creates a new medicine.
 */
export async function createMedicine(
  userId: string,
  data: { name: string; dosage?: string; times: string[] }
) {
  return prisma.medicine.create({
    data: { userId, ...data },
    select: MEDICINE_SELECT,
  })
}

/**
 * Updates an existing medicine. Only provided fields are changed.
 * @throws AppError 404 if not found
 */
export async function updateMedicine(
  id: string,
  userId: string,
  data: { name?: string; dosage?: string | null; times?: string[]; active?: boolean }
) {
  const existing = await prisma.medicine.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Medicine not found', 404)
  return prisma.medicine.update({
    where: { id },
    data,
    select: MEDICINE_SELECT,
  })
}

/**
 * Deletes a medicine and all its dose logs (cascade).
 * @throws AppError 404 if not found
 */
export async function deleteMedicine(id: string, userId: string) {
  const existing = await prisma.medicine.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Medicine not found', 404)
  await prisma.medicine.delete({ where: { id } })
}

/**
 * Returns today's dose logs for a user (UTC day boundary).
 * Shapes each log into DoseLogItem including medicineName and dosage.
 */
export async function getTodayDoses(userId: string) {
  const logs = await prisma.doseLog.findMany({
    where: {
      userId,
      scheduledAt: {
        gte: startOfDay(new Date()),
        lte: endOfDay(new Date()),
      },
    },
    select: DOSE_LOG_SELECT,
    orderBy: { scheduledAt: 'asc' },
  })

  return logs.map((log) => ({
    id: log.id,
    medicineId: log.medicineId,
    medicineName: log.medicine.name,
    dosage: log.medicine.dosage,
    scheduledAt: log.scheduledAt.toISOString(),
    status: log.status,
    loggedAt: log.loggedAt?.toISOString() ?? null,
  }))
}

/**
 * Logs a dose as TAKEN or SKIPPED, sets loggedAt to now.
 * @throws AppError 404 if dose log not found or not owned by user
 */
export async function logDose(id: string, userId: string, status: DoseStatus) {
  const existing = await prisma.doseLog.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Dose log not found', 404)

  const log = await prisma.doseLog.update({
    where: { id },
    data: { status, loggedAt: new Date() },
    select: DOSE_LOG_SELECT,
  })

  return {
    id: log.id,
    medicineId: log.medicineId,
    medicineName: log.medicine.name,
    dosage: log.medicine.dosage,
    scheduledAt: log.scheduledAt.toISOString(),
    status: log.status,
    loggedAt: log.loggedAt?.toISOString() ?? null,
  }
}

/**
 * Returns dose history for a medicine over the last N days (default 30).
 * @throws AppError 404 if medicine not owned by user
 */
export async function getMedicineHistory(medicineId: string, userId: string, days = 30) {
  const medicine = await prisma.medicine.findFirst({ where: { id: medicineId, userId } })
  if (!medicine) throw new AppError('Medicine not found', 404)

  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  const logs = await prisma.doseLog.findMany({
    where: { medicineId, userId, scheduledAt: { gte: since } },
    select: DOSE_LOG_SELECT,
    orderBy: { scheduledAt: 'desc' },
  })

  return logs.map((log) => ({
    id: log.id,
    medicineId: log.medicineId,
    medicineName: log.medicine.name,
    dosage: log.medicine.dosage,
    scheduledAt: log.scheduledAt.toISOString(),
    status: log.status,
    loggedAt: log.loggedAt?.toISOString() ?? null,
  }))
}

/**
 * Cron: generates today's dose log records for all active medicines.
 * Converts each medicine time (HH:mm) from the user's timezone to UTC.
 * Idempotent — upsert with no-op update, safe to run multiple times.
 */
export async function generateDailyDoses() {
  const medicines = await prisma.medicine.findMany({
    where: { active: true },
    include: { user: { select: { id: true, timezone: true } } },
  })

  for (const medicine of medicines) {
    const tz = medicine.user.timezone || 'UTC'
    // format uses date-fns-tz's timezone-aware version
    const todayInTz = format(new Date(), 'yyyy-MM-dd', { timeZone: tz })

    for (const time of medicine.times) {
      const localDateTimeStr = `${todayInTz} ${time}:00`
      const scheduledAt = fromZonedTime(localDateTimeStr, tz)

      await prisma.doseLog.upsert({
        where: {
          medicineId_scheduledAt: { medicineId: medicine.id, scheduledAt },
        },
        update: {},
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

/**
 * Cron: finds all PENDING doses due now that haven't been emailed,
 * sends grouped medicine reminder emails, creates in-app notifications.
 */
export async function notifyDueDoses() {
  const { createNotification } = await import('../notifications/notifications.service')
  const { sendMedicineReminderEmail } = await import('../../services/email.service')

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
      await prisma.doseLog.updateMany({
        where: { id: { in: doseIds } },
        data: { emailSent: true },
      })
    }

    const names = medicines.map((m) => m.name).join(', ')
    await createNotification(
      userId,
      'MEDICINE_REMINDER',
      'Medicine Reminder',
      `Time to take: ${names}`,
      undefined,
      emailSent
    )
  }
}
```

- [ ] **Step 3: Create medicines.controller.ts**

Create `backend/src/modules/medicines/medicines.controller.ts`:

```ts
import { Request, Response } from 'express'
import { AuthenticatedRequest } from '../../middleware/auth.middleware'
import { successResponse } from '../../utils/apiResponse'
import { DoseStatus } from '@prisma/client'
import {
  getMedicines,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  getTodayDoses,
  logDose,
  getMedicineHistory,
} from './medicines.service'

export async function list(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const medicines = await getMedicines(userId)
  res.json(successResponse({ medicines }))
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const { name, dosage, times } = req.body
  const medicine = await createMedicine(userId, { name, dosage, times })
  res.status(201).json(successResponse({ medicine }))
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const medicine = await updateMedicine(req.params['id'] as string, userId, req.body)
  res.json(successResponse({ medicine }))
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  await deleteMedicine(req.params['id'] as string, userId)
  res.status(204).send()
}

export async function todayDoses(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const doses = await getTodayDoses(userId)
  res.json(successResponse({ doses }))
}

export async function logDoseHandler(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const dose = await logDose(req.params['id'] as string, userId, req.body.status as DoseStatus)
  res.json(successResponse({ dose }))
}

export async function history(req: Request, res: Response): Promise<void> {
  const userId = (req as AuthenticatedRequest).user.id
  const days = req.query.days ? parseInt(req.query.days as string) : 30
  const logs = await getMedicineHistory(req.params['id'] as string, userId, days)
  res.json(successResponse({ logs }))
}
```

- [ ] **Step 4: Create medicines.router.ts**

Create `backend/src/modules/medicines/medicines.router.ts`:

```ts
import { Router } from 'express'
import { asyncHandler } from '../../utils/asyncHandler'
import { authMiddleware } from '../../middleware/auth.middleware'
import { validate } from '../../middleware/validate.middleware'
import { createMedicineSchema, updateMedicineSchema, logDoseSchema, historyQuerySchema } from './medicines.schema'
import { list, create, update, remove, todayDoses, logDoseHandler, history } from './medicines.controller'

const router = Router()
router.use(asyncHandler(authMiddleware))

// IMPORTANT: static routes before parameterized routes to avoid Express matching "doses" as :id
router.get('/doses/today', asyncHandler(todayDoses))
router.patch('/doses/:id', validate(logDoseSchema), asyncHandler(logDoseHandler))

router.get('/', asyncHandler(list))
router.post('/', validate(createMedicineSchema), asyncHandler(create))
router.patch('/:id', validate(updateMedicineSchema), asyncHandler(update))
router.delete('/:id', asyncHandler(remove))
router.get('/:id/history', validate(historyQuerySchema, 'query'), asyncHandler(history))

export default router
```

- [ ] **Step 5: Mount router in app.ts**

In `backend/src/app.ts`, add import after the last import:
```ts
import medicinesRouter from './modules/medicines/medicines.router'
```

Add mount before `app.use(errorMiddleware)`:
```ts
app.use('/api/medicines', medicinesRouter)
```

- [ ] **Step 6: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 7: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/medicines/ backend/src/app.ts && git commit -m "feat(medicines): add medicines module (schema, service, controller, router)"
```

---

## Task 6: Backend Tests for Medicines API

**Files:**
- Create: `backend/src/modules/medicines/medicines.test.ts`

Pattern: follows `reminders.test.ts` exactly — `api`, `createTestUser`, `getAuthToken`, `resetDb`, `disconnectTestDb`.

- [ ] **Step 1: Create medicines.test.ts**

Create `backend/src/modules/medicines/medicines.test.ts`:

```ts
import { api, createTestUser, getAuthToken } from '../../../tests/helpers/testServer'
import { resetDb, disconnectTestDb } from '../../../tests/helpers/testDb'

let token: string

beforeEach(async () => {
  await resetDb()
  await createTestUser()
  const auth = await getAuthToken()
  token = auth.accessToken
})

afterAll(async () => {
  await disconnectTestDb()
})

describe('POST /api/medicines', () => {
  it('creates a medicine with valid data', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Metformin', dosage: '500mg', times: ['08:00', '20:00'] })
    expect(res.status).toBe(201)
    expect(res.body.data.medicine.name).toBe('Metformin')
    expect(res.body.data.medicine.times).toEqual(['08:00', '20:00'])
    expect(res.body.data.medicine.active).toBe(true)
  })

  it('creates a medicine without dosage', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Vitamin D', times: ['09:00'] })
    expect(res.status).toBe(201)
    expect(res.body.data.medicine.dosage).toBeNull()
  })

  it('rejects more than 4 times', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Multi', times: ['08:00', '10:00', '14:00', '18:00', '22:00'] })
    expect(res.status).toBe(400)
  })

  it('rejects invalid time format', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Med', times: ['8am'] })
    expect(res.status).toBe(400)
  })

  it('rejects empty times array', async () => {
    const res = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Med', times: [] })
    expect(res.status).toBe(400)
  })

  it('requires auth', async () => {
    const res = await api.post('/api/medicines').send({ name: 'Med', times: ['08:00'] })
    expect(res.status).toBe(401)
  })
})

describe('GET /api/medicines', () => {
  it('returns empty list when no medicines', async () => {
    const res = await api.get('/api/medicines').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.medicines).toEqual([])
  })

  it('returns user medicines', async () => {
    await api.post('/api/medicines').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aspirin', times: ['08:00'] })
    const res = await api.get('/api/medicines').set('Authorization', `Bearer ${token}`)
    expect(res.body.data.medicines).toHaveLength(1)
    expect(res.body.data.medicines[0].name).toBe('Aspirin')
  })
})

describe('PATCH /api/medicines/:id', () => {
  it('updates medicine name', async () => {
    const create = await api.post('/api/medicines').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Old Name', times: ['08:00'] })
    const id = create.body.data.medicine.id
    const res = await api.patch(`/api/medicines/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New Name' })
    expect(res.status).toBe(200)
    expect(res.body.data.medicine.name).toBe('New Name')
  })

  it('can deactivate a medicine', async () => {
    const create = await api.post('/api/medicines').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Med', times: ['08:00'] })
    const id = create.body.data.medicine.id
    const res = await api.patch(`/api/medicines/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ active: false })
    expect(res.body.data.medicine.active).toBe(false)
  })

  it('returns 404 for medicine not owned by user', async () => {
    await createTestUser({ email: 'other@test.com' })
    const otherAuth = await getAuthToken('other@test.com', 'password123')
    const create = await api.post('/api/medicines')
      .set('Authorization', `Bearer ${otherAuth.accessToken}`)
      .send({ name: 'Other Med', times: ['08:00'] })
    const id = create.body.data.medicine.id
    const res = await api.patch(`/api/medicines/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Hacked' })
    expect(res.status).toBe(404)
  })
})

describe('DELETE /api/medicines/:id', () => {
  it('deletes a medicine', async () => {
    const create = await api.post('/api/medicines').set('Authorization', `Bearer ${token}`)
      .send({ name: 'To Delete', times: ['08:00'] })
    const id = create.body.data.medicine.id
    const res = await api.delete(`/api/medicines/${id}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(204)
    const list = await api.get('/api/medicines').set('Authorization', `Bearer ${token}`)
    expect(list.body.data.medicines).toHaveLength(0)
  })
})

describe('GET /api/medicines/doses/today', () => {
  it('returns empty array when no doses generated', async () => {
    const res = await api.get('/api/medicines/doses/today').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.data.doses).toEqual([])
  })
})

describe('PATCH /api/medicines/doses/:id', () => {
  it('logs a dose as TAKEN', async () => {
    // Create medicine and manually insert a dose log for today via direct DB
    const { prisma } = await import('../../config/database')
    const med = await prisma.medicine.create({
      data: { userId: (await prisma.user.findFirst())!.id, name: 'Test Med', times: ['08:00'] },
    })
    const dose = await prisma.doseLog.create({
      data: {
        medicineId: med.id,
        userId: med.userId,
        scheduledAt: new Date(),
        status: 'PENDING',
      },
    })
    const res = await api.patch(`/api/medicines/doses/${dose.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'TAKEN' })
    expect(res.status).toBe(200)
    expect(res.body.data.dose.status).toBe('TAKEN')
    expect(res.body.data.dose.loggedAt).not.toBeNull()
  })

  it('rejects invalid status', async () => {
    const res = await api.patch('/api/medicines/doses/fake-id')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'MAYBE' })
    expect(res.status).toBe(400)
  })
})

describe('generateDailyDoses idempotency', () => {
  it('running twice produces no duplicate dose logs', async () => {
    const { prisma } = await import('../../config/database')
    const { generateDailyDoses } = await import('./medicines.service')
    const userId = (await prisma.user.findFirst())!.id

    await prisma.medicine.create({
      data: { userId, name: 'Idempotency Test Med', times: ['09:00'] },
    })

    await generateDailyDoses()
    await generateDailyDoses()

    const doses = await prisma.doseLog.findMany({ where: { userId } })
    // Should only have 1 dose log despite running twice
    expect(doses).toHaveLength(1)
  })
})
```

- [ ] **Step 2: Run tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test -- --testPathPattern="medicines"
```

Expected: All tests pass

- [ ] **Step 3: Run full backend test suite**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test
```

Expected: 0 regressions

- [ ] **Step 4: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/medicines/medicines.test.ts && git commit -m "test(medicines): add integration tests for medicines API"
```

---

## Task 7: Cron Jobs for Medicines

**Files:**
- Modify: `backend/src/modules/cron/cron.router.ts`
- Modify: `backend/vercel.json`

- [ ] **Step 1: Add cron routes to cron.router.ts**

In `backend/src/modules/cron/cron.router.ts`, add import at the top:

```ts
import { generateDailyDoses, notifyDueDoses } from '../medicines/medicines.service'
```

Add two new routes after the existing `/update-streaks` route:

```ts
cronRouter.post('/medicines/generate', async (req: Request, res: Response) => {
  if (!verifyCronSecret(req, res)) return
  try {
    await generateDailyDoses()
    res.json({ ok: true })
  } catch (err) {
    logger.error('cron', 'Error generating daily doses', err)
    res.status(500).json({ error: 'Failed' })
  }
})

cronRouter.post('/medicines/notify', async (req: Request, res: Response) => {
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

- [ ] **Step 2: Add cron schedule entries to vercel.json**

In `backend/vercel.json`, add two entries to the `crons` array:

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

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 4: Run tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/backend" && npm test
```

Expected: All tests pass

- [ ] **Step 5: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add backend/src/modules/cron/cron.router.ts backend/vercel.json backend/package.json backend/package-lock.json && git commit -m "feat(medicines): add cron jobs for daily dose generation and hourly notifications"
```

---

## Task 8: Frontend Types, Service, Hooks

**Files:**
- Create: `frontend/src/types/medicine.types.ts`
- Create: `frontend/src/services/medicines.service.ts`
- Create: `frontend/src/hooks/useMedicines.ts`

- [ ] **Step 1: Create medicine.types.ts**

Create `frontend/src/types/medicine.types.ts`:

```ts
export interface Medicine {
  id: string
  name: string
  dosage: string | null
  times: string[]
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

- [ ] **Step 2: Create medicines.service.ts**

Create `frontend/src/services/medicines.service.ts`:

```ts
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { Medicine, DoseLogItem, CreateMedicineInput, UpdateMedicineInput } from '@/types/medicine.types'

export const medicinesService = {
  getMedicines: async () => {
    const { data } = await api.get<ApiResponse<{ medicines: Medicine[] }>>('/api/medicines')
    return data.data
  },

  createMedicine: async (input: CreateMedicineInput) => {
    const { data } = await api.post<ApiResponse<{ medicine: Medicine }>>('/api/medicines', input)
    return data.data
  },

  updateMedicine: async (id: string, input: UpdateMedicineInput) => {
    const { data } = await api.patch<ApiResponse<{ medicine: Medicine }>>(`/api/medicines/${id}`, input)
    return data.data
  },

  deleteMedicine: async (id: string) => {
    await api.delete(`/api/medicines/${id}`)
  },

  getTodayDoses: async () => {
    const { data } = await api.get<ApiResponse<{ doses: DoseLogItem[] }>>('/api/medicines/doses/today')
    return data.data
  },

  logDose: async (id: string, status: 'TAKEN' | 'SKIPPED') => {
    const { data } = await api.patch<ApiResponse<{ dose: DoseLogItem }>>(`/api/medicines/doses/${id}`, { status })
    return data.data
  },
}
```

- [ ] **Step 3: Create useMedicines.ts**

Create `frontend/src/hooks/useMedicines.ts`:

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { medicinesService } from '@/services/medicines.service'
import type { CreateMedicineInput, UpdateMedicineInput, DoseLogItem } from '@/types/medicine.types'

export function useMedicines() {
  return useQuery({
    queryKey: ['medicines'],
    queryFn: () => medicinesService.getMedicines(),
  })
}

export function useCreateMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateMedicineInput) => medicinesService.createMedicine(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['medicines'] }),
  })
}

export function useUpdateMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMedicineInput }) =>
      medicinesService.updateMedicine(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['medicines'] }),
  })
}

export function useDeleteMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => medicinesService.deleteMedicine(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['medicines'] }),
  })
}

export function useTodayDoses() {
  return useQuery({
    queryKey: ['doses', 'today'],
    queryFn: () => medicinesService.getTodayDoses(),
  })
}

export function useLogDose() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'TAKEN' | 'SKIPPED' }) =>
      medicinesService.logDose(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ['doses', 'today'] })
      const prevData = queryClient.getQueryData<{ doses: DoseLogItem[] }>(['doses', 'today'])
      queryClient.setQueryData(['doses', 'today'], (old: unknown) => {
        const oldData = old as { doses: DoseLogItem[] } | undefined
        if (!oldData?.doses) return old
        return {
          ...oldData,
          doses: oldData.doses.map((d) =>
            d.id === id
              ? { ...d, status, loggedAt: new Date().toISOString() }
              : d
          ),
        }
      })
      return { prevData }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevData) {
        queryClient.setQueryData(['doses', 'today'], ctx.prevData)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['doses', 'today'] })
    },
  })
}
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 5: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add frontend/src/types/medicine.types.ts frontend/src/services/medicines.service.ts frontend/src/hooks/useMedicines.ts && git commit -m "feat(medicines): add frontend types, service, and hooks"
```

---

## Task 9: DoseSchedule Component

**Files:**
- Create: `frontend/src/components/medicines/DoseSchedule.tsx`

- [ ] **Step 1: Create DoseSchedule.tsx**

Create `frontend/src/components/medicines/DoseSchedule.tsx`:

```tsx
'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { useLogDose } from '@/hooks/useMedicines'
import type { DoseLogItem } from '@/types/medicine.types'

interface DoseScheduleProps {
  doses: DoseLogItem[]
  isLoading: boolean
}

function formatTime(isoString: string) {
  return new Date(isoString).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function DoseSchedule({ doses, isLoading }: DoseScheduleProps) {
  const { mutate: logDose, isPending } = useLogDose()

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 bg-[#0d1420] animate-pulse rounded-lg" />
        ))}
      </div>
    )
  }

  if (doses.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        No doses scheduled for today. Add a medicine to get started.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      {doses.map((dose) => (
        <div
          key={dose.id}
          className={`flex items-center justify-between px-4 py-3 rounded-lg border ${
            dose.status === 'TAKEN'
              ? 'bg-[#0d1420] border-green-800/40 opacity-70'
              : dose.status === 'SKIPPED'
              ? 'bg-[#0d1420] border-[#1e2d40] opacity-50'
              : 'bg-[#111827] border-[#1e2d40]'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono text-muted-foreground w-16 flex-shrink-0">
              {formatTime(dose.scheduledAt)}
            </span>
            <div>
              <p
                className={`text-sm font-medium ${
                  dose.status === 'SKIPPED' ? 'line-through text-muted-foreground' : ''
                }`}
              >
                {dose.medicineName}
              </p>
              {dose.dosage && (
                <p className="text-xs text-muted-foreground">{dose.dosage}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {dose.status === 'TAKEN' && (
              <span className="text-xs text-green-400">
                ✓ Taken {dose.loggedAt ? `at ${formatTime(dose.loggedAt)}` : ''}
              </span>
            )}
            {dose.status === 'SKIPPED' && (
              <span className="text-xs text-muted-foreground">Skipped</span>
            )}
            {dose.status === 'PENDING' && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs border-green-700 text-green-400 hover:bg-green-900/20"
                  disabled={isPending}
                  onClick={() => logDose({ id: dose.id, status: 'TAKEN' })}
                >
                  Take
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-white"
                  disabled={isPending}
                  onClick={() => logDose({ id: dose.id, status: 'SKIPPED' })}
                >
                  Skip
                </Button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add frontend/src/components/medicines/DoseSchedule.tsx && git commit -m "feat(medicines): add DoseSchedule component with optimistic Take/Skip"
```

---

## Task 10: MedicineCard Component

**Files:**
- Create: `frontend/src/components/medicines/MedicineCard.tsx`

- [ ] **Step 1: Create MedicineCard.tsx**

Create `frontend/src/components/medicines/MedicineCard.tsx`:

```tsx
'use client'

import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Pencil, Trash2 } from 'lucide-react'
import { useDeleteMedicine } from '@/hooks/useMedicines'
import type { Medicine } from '@/types/medicine.types'

interface MedicineCardProps {
  medicine: Medicine
  onEdit: (medicine: Medicine) => void
}

function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const date = new Date()
  date.setHours(h, m)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
}

export function MedicineCard({ medicine, onEdit }: MedicineCardProps) {
  const { mutate: deleteMedicine, isPending } = useDeleteMedicine()

  return (
    <Card className="bg-[#111827] border border-[#1e2d40]">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{medicine.name}</p>
            {medicine.dosage && (
              <p className="text-xs text-muted-foreground">{medicine.dosage}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              {medicine.times.map(formatTime).join(', ')}
            </p>
          </div>
          <div className="flex gap-1 flex-shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-white"
              onClick={() => onEdit(medicine)}
            >
              <Pencil size={13} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
              disabled={isPending}
              onClick={() => deleteMedicine(medicine.id)}
            >
              <Trash2 size={13} />
            </Button>
          </div>
        </div>
        {!medicine.active && (
          <span className="mt-2 inline-block text-xs bg-[#1e2d40] text-muted-foreground px-2 py-0.5 rounded-full">
            Inactive
          </span>
        )}
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add frontend/src/components/medicines/MedicineCard.tsx && git commit -m "feat(medicines): add MedicineCard component"
```

---

## Task 11: MedicineForm Component

**Files:**
- Create: `frontend/src/components/medicines/MedicineForm.tsx`

- [ ] **Step 1: Create MedicineForm.tsx**

Create `frontend/src/components/medicines/MedicineForm.tsx`:

```tsx
'use client'

import React, { useEffect, useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, X } from 'lucide-react'
import { useCreateMedicine, useUpdateMedicine } from '@/hooks/useMedicines'
import type { Medicine } from '@/types/medicine.types'

interface MedicineFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  medicine?: Medicine
}

export function MedicineForm({ open, onOpenChange, medicine }: MedicineFormProps) {
  const [name, setName] = useState('')
  const [dosage, setDosage] = useState('')
  const [times, setTimes] = useState<string[]>(['08:00'])

  const { mutate: createMedicine, isPending: isCreating } = useCreateMedicine()
  const { mutate: updateMedicine, isPending: isUpdating } = useUpdateMedicine()
  const isPending = isCreating || isUpdating

  // Pre-fill form when editing
  useEffect(() => {
    if (medicine) {
      setName(medicine.name)
      setDosage(medicine.dosage ?? '')
      setTimes(medicine.times.length > 0 ? medicine.times : ['08:00'])
    } else {
      setName('')
      setDosage('')
      setTimes(['08:00'])
    }
  }, [medicine, open])

  function addTime() {
    if (times.length < 4) setTimes([...times, '08:00'])
  }

  function removeTime(index: number) {
    setTimes(times.filter((_, i) => i !== index))
  }

  function updateTime(index: number, value: string) {
    setTimes(times.map((t, i) => (i === index ? value : t)))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload = {
      name: name.trim(),
      dosage: dosage.trim() || undefined,
      times,
    }
    if (medicine) {
      updateMedicine(
        { id: medicine.id, data: payload },
        { onSuccess: () => onOpenChange(false) }
      )
    } else {
      createMedicine(payload, { onSuccess: () => onOpenChange(false) })
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="bg-[#0d1117] border-[#1e2d40] text-white">
        <SheetHeader>
          <SheetTitle className="text-white">
            {medicine ? 'Edit Medicine' : 'Add Medicine'}
          </SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="med-name">Name</Label>
            <Input
              id="med-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Metformin"
              required
              className="bg-[#111827] border-[#1e2d40]"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="med-dosage">Dosage (optional)</Label>
            <Input
              id="med-dosage"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="e.g. 500mg"
              className="bg-[#111827] border-[#1e2d40]"
            />
          </div>
          <div className="space-y-2">
            <Label>Times (up to 4)</Label>
            <div className="space-y-2">
              {times.map((time, index) => (
                <div key={index} className="flex gap-2 items-center">
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => updateTime(index, e.target.value)}
                    required
                    className="flex-1 rounded-md border border-[#1e2d40] bg-[#111827] px-3 py-2 text-sm text-white"
                  />
                  {times.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => removeTime(index)}
                    >
                      <X size={14} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {times.length < 4 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground hover:text-white mt-1"
                onClick={addTime}
              >
                <Plus size={13} className="mr-1" />
                Add time
              </Button>
            )}
          </div>
          <div className="pt-2">
            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700"
              disabled={isPending || !name.trim()}
            >
              {medicine ? 'Save changes' : 'Add Medicine'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add frontend/src/components/medicines/MedicineForm.tsx && git commit -m "feat(medicines): add MedicineForm sheet component"
```

---

## Task 12: Medicines Page

**Files:**
- Create: `frontend/src/app/(app)/medicines/page.tsx`

- [ ] **Step 1: Create page.tsx**

Create `frontend/src/app/(app)/medicines/page.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useMedicines, useTodayDoses } from '@/hooks/useMedicines'
import { DoseSchedule } from '@/components/medicines/DoseSchedule'
import { MedicineCard } from '@/components/medicines/MedicineCard'
import { MedicineForm } from '@/components/medicines/MedicineForm'
import type { Medicine } from '@/types/medicine.types'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function MedicinesPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editingMedicine, setEditingMedicine] = useState<Medicine | undefined>()

  const { data: medicinesData, isLoading: medicinesLoading } = useMedicines()
  const { data: dosesData, isLoading: dosesLoading } = useTodayDoses()

  const medicines = medicinesData?.medicines ?? []
  const doses = dosesData?.doses ?? []

  function handleEdit(medicine: Medicine) {
    setEditingMedicine(medicine)
    setFormOpen(true)
  }

  function handleAdd() {
    setEditingMedicine(undefined)
    setFormOpen(true)
  }

  return (
    <FadeContentAny className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">
          <ShinyText>Medicines</ShinyText>
        </h1>
        <Button onClick={handleAdd}>+ Add Medicine</Button>
      </div>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Today&apos;s Schedule
        </h2>
        <DoseSchedule doses={doses} isLoading={dosesLoading} />
      </section>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          My Medicines
        </h2>
        {medicinesLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-[#0d1420] animate-pulse rounded-lg" />
            ))}
          </div>
        ) : medicines.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No medicines added yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {medicines.map((medicine) => (
              <MedicineCard key={medicine.id} medicine={medicine} onEdit={handleEdit} />
            ))}
          </div>
        )}
      </section>

      <MedicineForm
        open={formOpen}
        onOpenChange={setFormOpen}
        medicine={editingMedicine}
      />
    </FadeContentAny>
  )
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add "frontend/src/app/(app)/medicines/" && git commit -m "feat(medicines): add /medicines page"
```

---

## Task 13: Update Navigation

**Files:**
- Modify: `frontend/src/components/layout/Sidebar.tsx`
- Modify: `frontend/src/components/layout/BottomNav.tsx`
- Modify: `frontend/src/components/layout/__tests__/BottomNav.test.tsx`

- [ ] **Step 1: Add Medicines to Sidebar**

In `frontend/src/components/layout/Sidebar.tsx`:

Change the import line to add `Pill`:
```ts
import { LayoutDashboard, CheckSquare, Target, BarChart3, Settings, Pill } from 'lucide-react'
```

Add to the `navItems` array after Goals:
```ts
{ href: '/medicines', label: 'Medicines', icon: Pill },
```

- [ ] **Step 2: Add Medicines to BottomNav**

In `frontend/src/components/layout/BottomNav.tsx`:

Change the import line to add `Pill`:
```ts
import { LayoutDashboard, CheckSquare, Target, BarChart3, Settings, Pill } from 'lucide-react'
```

Add to the `navItems` array after Goals:
```ts
{ href: '/medicines', label: 'Medicines', icon: Pill },
```

- [ ] **Step 3: Update BottomNav test to expect 6 tabs**

In `frontend/src/components/layout/__tests__/BottomNav.test.tsx`:

Update the first test:
```ts
it('renders all 6 nav tabs', () => {
  render(<BottomNav />)
  expect(screen.getByLabelText('Dashboard')).toBeInTheDocument()
  expect(screen.getByLabelText('Tasks')).toBeInTheDocument()
  expect(screen.getByLabelText('Goals')).toBeInTheDocument()
  expect(screen.getByLabelText('Analytics')).toBeInTheDocument()
  expect(screen.getByLabelText('Settings')).toBeInTheDocument()
  expect(screen.getByLabelText('Medicines')).toBeInTheDocument()
})
```

- [ ] **Step 4: Run frontend tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test -- --testPathPattern="BottomNav"
```

Expected: PASS

- [ ] **Step 5: Verify TypeScript compiles**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npx tsc --noEmit
```

Expected: 0 errors

- [ ] **Step 6: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add frontend/src/components/layout/Sidebar.tsx frontend/src/components/layout/BottomNav.tsx "frontend/src/components/layout/__tests__/BottomNav.test.tsx" && git commit -m "feat(medicines): add Medicines nav entry to sidebar and bottom nav"
```

---

## Task 14: Frontend Component Tests

**Files:**
- Create: `frontend/src/components/medicines/__tests__/DoseSchedule.test.tsx`
- Create: `frontend/src/components/medicines/__tests__/MedicineCard.test.tsx`

- [ ] **Step 1: Create DoseSchedule.test.tsx**

Create `frontend/src/components/medicines/__tests__/DoseSchedule.test.tsx`:

```tsx
import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { DoseSchedule } from '../DoseSchedule'
import type { DoseLogItem } from '@/types/medicine.types'

// Mock useLogDose hook
jest.mock('@/hooks/useMedicines', () => ({
  useLogDose: () => ({ mutate: jest.fn(), isPending: false }),
}))

const pendingDose: DoseLogItem = {
  id: 'dose-1',
  medicineId: 'med-1',
  medicineName: 'Metformin',
  dosage: '500mg',
  scheduledAt: new Date().toISOString(),
  status: 'PENDING',
  loggedAt: null,
}

const takenDose: DoseLogItem = {
  ...pendingDose,
  id: 'dose-2',
  status: 'TAKEN',
  loggedAt: new Date().toISOString(),
}

const skippedDose: DoseLogItem = {
  ...pendingDose,
  id: 'dose-3',
  status: 'SKIPPED',
  loggedAt: new Date().toISOString(),
}

describe('DoseSchedule', () => {
  it('shows empty state when no doses', () => {
    render(<DoseSchedule doses={[]} isLoading={false} />)
    expect(screen.getByText(/no doses scheduled/i)).toBeInTheDocument()
  })

  it('shows Take and Skip buttons for PENDING dose', () => {
    render(<DoseSchedule doses={[pendingDose]} isLoading={false} />)
    expect(screen.getByRole('button', { name: /take/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /skip/i })).toBeInTheDocument()
  })

  it('shows Taken status for TAKEN dose — no action buttons', () => {
    render(<DoseSchedule doses={[takenDose]} isLoading={false} />)
    expect(screen.getByText(/✓ taken/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /take/i })).not.toBeInTheDocument()
  })

  it('shows Skipped status for SKIPPED dose', () => {
    render(<DoseSchedule doses={[skippedDose]} isLoading={false} />)
    expect(screen.getByText(/skipped/i)).toBeInTheDocument()
  })

  it('shows medicine name and dosage', () => {
    render(<DoseSchedule doses={[pendingDose]} isLoading={false} />)
    expect(screen.getByText('Metformin')).toBeInTheDocument()
    expect(screen.getByText('500mg')).toBeInTheDocument()
  })

  it('calls logDose with TAKEN when Take is clicked', () => {
    const mockMutate = jest.fn()
    jest.mocked(require('@/hooks/useMedicines').useLogDose).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    })
    render(<DoseSchedule doses={[pendingDose]} isLoading={false} />)
    fireEvent.click(screen.getByRole('button', { name: /take/i }))
    expect(mockMutate).toHaveBeenCalledWith({ id: 'dose-1', status: 'TAKEN' })
  })

  it('renders loading skeletons when isLoading', () => {
    const { container } = render(<DoseSchedule doses={[]} isLoading={true} />)
    const skeletons = container.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: Create MedicineCard.test.tsx**

Create `frontend/src/components/medicines/__tests__/MedicineCard.test.tsx`:

```tsx
import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { MedicineCard } from '../MedicineCard'
import type { Medicine } from '@/types/medicine.types'

jest.mock('@/hooks/useMedicines', () => ({
  useDeleteMedicine: () => ({ mutate: jest.fn(), isPending: false }),
}))

const medicine: Medicine = {
  id: 'med-1',
  name: 'Metformin',
  dosage: '500mg',
  times: ['08:00', '20:00'],
  active: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

describe('MedicineCard', () => {
  it('renders medicine name and dosage', () => {
    render(<MedicineCard medicine={medicine} onEdit={jest.fn()} />)
    expect(screen.getByText('Metformin')).toBeInTheDocument()
    expect(screen.getByText('500mg')).toBeInTheDocument()
  })

  it('renders formatted times', () => {
    render(<MedicineCard medicine={medicine} onEdit={jest.fn()} />)
    // Times should be formatted (8:00 AM, 8:00 PM)
    expect(screen.getByText(/8:00 AM/)).toBeInTheDocument()
  })

  it('calls onEdit when edit button clicked', () => {
    const onEdit = jest.fn()
    render(<MedicineCard medicine={medicine} onEdit={onEdit} />)
    fireEvent.click(screen.getByRole('button', { name: '' })) // pencil icon button
    // Find edit button by position (first button)
    const buttons = screen.getAllByRole('button')
    fireEvent.click(buttons[0])
    expect(onEdit).toHaveBeenCalledWith(medicine)
  })

  it('shows Inactive badge for inactive medicine', () => {
    render(<MedicineCard medicine={{ ...medicine, active: false }} onEdit={jest.fn()} />)
    expect(screen.getByText('Inactive')).toBeInTheDocument()
  })
})
```

- [ ] **Step 3: Run tests**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test -- --testPathPattern="medicines"
```

Expected: All tests pass

- [ ] **Step 4: Run full frontend test suite**

```bash
cd "/Users/gauravjain/ai-projects/planner app/frontend" && npm test
```

Expected: 0 regressions

- [ ] **Step 5: Commit**

```bash
cd "/Users/gauravjain/ai-projects/planner app" && git add "frontend/src/components/medicines/__tests__/" && git commit -m "test(medicines): add component tests for DoseSchedule and MedicineCard"
```

---

## Verification

After all tasks complete:

- [ ] `cd backend && npx tsc --noEmit` — 0 errors
- [ ] `cd backend && npm test` — 0 regressions
- [ ] `cd frontend && npx tsc --noEmit` — 0 errors
- [ ] `cd frontend && npm test` — 0 regressions
- [ ] Manual: Navigate to `/medicines` — page loads
- [ ] Manual: Click "+ Add Medicine" → form opens; add name + dosage + 2 times → saves → appears in grid
- [ ] Manual: Click Edit on a medicine → form pre-fills → save → updates card
- [ ] Manual: Click Delete → medicine removed
- [ ] Manual: Trigger `POST /api/cron/medicines/generate` in dev (no CRON_SECRET needed locally) → check DB for dose logs
- [ ] Manual: Trigger `POST /api/cron/medicines/notify` → check inbox at `planner@verification.snapbooks.co.in`
- [ ] Manual: Click Take on a PENDING dose → immediately shows ✓ Taken (optimistic)
- [ ] Manual: Refresh → Taken status persists
- [ ] Manual: Sidebar and bottom nav show Medicines link; active state highlights correctly
