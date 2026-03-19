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
