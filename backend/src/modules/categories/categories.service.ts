import { prisma } from '../../config/database'
import { AppError } from '../../utils/errors'

export async function getCategories(userId: string) {
  return prisma.category.findMany({
    where: { userId },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, color: true, createdAt: true },
  })
}

export async function createCategory(userId: string, name: string, color?: string) {
  const existing = await prisma.category.findUnique({
    where: { name_userId: { name, userId } },
  })
  if (existing) throw new AppError('Category with this name already exists', 409)
  return prisma.category.create({
    data: { name, color: color ?? '#6366f1', userId },
    select: { id: true, name: true, color: true, createdAt: true },
  })
}

export async function updateCategory(id: string, userId: string, data: { name?: string; color?: string }) {
  const existing = await prisma.category.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Category not found', 404)
  if (data.name && data.name !== existing.name) {
    const dup = await prisma.category.findUnique({
      where: { name_userId: { name: data.name, userId } },
    })
    if (dup) throw new AppError('Category with this name already exists', 409)
  }
  return prisma.category.update({
    where: { id },
    data,
    select: { id: true, name: true, color: true, createdAt: true },
  })
}

export async function deleteCategory(id: string, userId: string) {
  const existing = await prisma.category.findFirst({ where: { id, userId } })
  if (!existing) throw new AppError('Category not found', 404)
  await prisma.category.delete({ where: { id } })
}
