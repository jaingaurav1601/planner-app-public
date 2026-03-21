import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'
import { fromZonedTime, format } from 'date-fns-tz'
import { DoseStatus } from '@prisma/client'
import { awardXP } from '../gamification/gamification.service'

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

export async function getMedicines(userId: string) {
  return prisma.medicine.findMany({
    where: { userId },
    select: MEDICINE_SELECT,
    orderBy: { createdAt: 'asc' },
  })
}

export async function createMedicine(
  userId: string,
  data: { name: string; dosage?: string; times: string[] }
) {
  const medicine = await prisma.medicine.create({
    data: { userId, ...data },
    include: { user: { select: { id: true, timezone: true } } },
  })

  // Generate today's dose logs immediately so the user sees them right away
  const tz = medicine.user.timezone || 'UTC'
  const todayInTz = format(new Date(), 'yyyy-MM-dd', { timeZone: tz })
  const upserts = medicine.times.map((time) => {
    const scheduledAt = fromZonedTime(`${todayInTz} ${time}:00`, tz)
    return prisma.doseLog.upsert({
      where: { medicineId_scheduledAt: { medicineId: medicine.id, scheduledAt } },
      update: {},
      create: { medicineId: medicine.id, userId, scheduledAt, status: 'PENDING' },
    })
  })
  await Promise.all(upserts)

  return prisma.medicine.findUniqueOrThrow({ where: { id: medicine.id }, select: MEDICINE_SELECT })
}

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

export async function deleteMedicine(id: string, userId: string) {
  const existing = await prisma.medicine.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Medicine not found', 404)
  await prisma.medicine.delete({ where: { id } })
}

export async function getTodayDoses(userId: string) {
  const logs = await prisma.doseLog.findMany({
    where: {
      userId,
      scheduledAt: {
        gte: new Date(new Date().setUTCHours(0, 0, 0, 0)),
        lte: new Date(new Date().setUTCHours(23, 59, 59, 999)),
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

export async function logDose(id: string, userId: string, status: DoseStatus) {
  const existing = await prisma.doseLog.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Dose log not found', 404)

  const log = await prisma.doseLog.update({
    where: { id },
    data: { status, loggedAt: new Date() },
    select: DOSE_LOG_SELECT,
  })

  if (status === 'TAKEN') {
    const medicineName = log.medicine.name
    const dosage = log.medicine.dosage
    const taskTitle = dosage ? `Took ${medicineName} ${dosage}` : `Took ${medicineName}`

    await Promise.all([
      // Create a completed task so it shows in the task activity log
      prisma.task.create({
        data: {
          userId,
          title: taskTitle,
          status: 'DONE',
          completedAt: new Date(),
          priority: 'MEDIUM',
        },
      }),
      // Award 5 XP for taking a dose
      awardXP(userId, 'PRODUCTIVITY', 5, 'HABIT_COMPLETE', {
        doseLogId: id,
        medicineName,
      }),
    ])
  }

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
 * Idempotent — upsert with no-op update, safe to run multiple times.
 */
export async function generateDailyDoses() {
  const medicines = await prisma.medicine.findMany({
    where: { active: true },
    include: { user: { select: { id: true, timezone: true } } },
  })

  const upserts: Promise<unknown>[] = []
  for (const medicine of medicines) {
    const tz = medicine.user.timezone || 'UTC'
    const todayInTz = format(new Date(), 'yyyy-MM-dd', { timeZone: tz })

    for (const time of medicine.times) {
      const localDateTimeStr = `${todayInTz} ${time}:00`
      const scheduledAt = fromZonedTime(localDateTimeStr, tz)

      upserts.push(
        prisma.doseLog.upsert({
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
      )
    }
  }
  await Promise.all(upserts)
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
