import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { TasksResponse, Task, CreateTaskInput, UpdateTaskInput } from '@/types/task.types'
import type { XPResult } from '@/types/gamification.types'

export const tasksService = {
  getTasks: async (params?: Record<string, string>) => {
    const { data } = await api.get<ApiResponse<TasksResponse>>('/api/tasks', { params })
    return data.data
  },

  getTodayTasks: async () => {
    const { data } = await api.get<ApiResponse<{ tasks: Task[] }>>('/api/tasks/today')
    return data.data
  },

  createTask: async (input: CreateTaskInput) => {
    const { data } = await api.post<ApiResponse<{ task: Task }>>('/api/tasks', input)
    return data.data
  },

  updateTask: async (id: string, input: UpdateTaskInput) => {
    const { data } = await api.patch<ApiResponse<{ task: Task }>>(`/api/tasks/${id}`, input)
    return data.data
  },

  completeTask: async (id: string) => {
    const { data } = await api.patch<ApiResponse<{ task: Task; streakUpdated: boolean; xpResult?: XPResult }>>(`/api/tasks/${id}/complete`)
    return data.data
  },

  deleteTask: async (id: string) => {
    await api.delete(`/api/tasks/${id}`)
  },
}
