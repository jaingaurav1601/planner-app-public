import { PrismaClient } from '@prisma/client'

const DATABASE_TEST_URL =
  process.env.DATABASE_TEST_URL || 'postgresql://postgres:password@localhost:5432/plannerdb_test'

export const testPrisma = new PrismaClient({
  datasources: { db: { url: DATABASE_TEST_URL } },
})

export async function resetDb() {
  // Delete in child-first order to respect FK constraints
  await testPrisma.notification.deleteMany()
  await testPrisma.reminder.deleteMany()
  await testPrisma.goalTask.deleteMany()
  await testPrisma.taskCompletionLog.deleteMany()
  await testPrisma.doseLog.deleteMany()
  await testPrisma.medicine.deleteMany()
  await testPrisma.refreshToken.deleteMany()
  await testPrisma.streak.deleteMany()
  await testPrisma.projectInvite.deleteMany()
  await testPrisma.projectMember.deleteMany()
  await testPrisma.project.deleteMany()
  await testPrisma.task.deleteMany()
  await testPrisma.goal.deleteMany()
  await testPrisma.category.deleteMany()
  await testPrisma.xPLog.deleteMany()
  await testPrisma.userLevel.deleteMany()
  await testPrisma.userAchievement.deleteMany()
  await testPrisma.achievement.deleteMany()
  await testPrisma.caregiverInvite.deleteMany()
  await testPrisma.caregiverLink.deleteMany()
  await testPrisma.user.deleteMany()
}

export async function disconnectTestDb() {
  await testPrisma.$disconnect()
}
