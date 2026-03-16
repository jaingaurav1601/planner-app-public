import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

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

  const task = await prisma.task.create({
    data: {
      title: 'Complete project proposal',
      description: 'Write and submit the Q2 project proposal',
      priority: 'HIGH',
      userId: user.id,
      categoryId: category.id,
    },
  })

  console.log('Created task:', task.title)

  const goal = await prisma.goal.create({
    data: {
      title: 'Complete onboarding',
      type: 'DAILY',
      userId: user.id,
      startDate: new Date(),
      targetDate: new Date(new Date().setHours(23, 59, 59, 999)),
      goalTasks: { create: { taskId: task.id } },
    },
  })

  console.log('Created goal:', goal.title)
  console.log('Seeding complete!')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
