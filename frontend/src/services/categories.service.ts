import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { Category } from '@/types/categories.types'

export const categoriesService = {
  getCategories: async (): Promise<Category[]> => {
    const { data } = await api.get<ApiResponse<{ categories: Category[] }>>('/api/categories')
    return data.data.categories
  },

  createCategory: async (input: { name: string; color: string }): Promise<Category> => {
    const { data } = await api.post<ApiResponse<{ category: Category }>>('/api/categories', input)
    return data.data.category
  },

  deleteCategory: async (id: string): Promise<void> => {
    await api.delete(`/api/categories/${id}`)
  },
}
