export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED'

export interface Task {
  id: string
  title: string
  description?: string
  status: TaskStatus
  priority: Priority
  scheduledAt?: string
  dueDate?: string
  completedAt?: string
  categoryId?: string
  category?: { id: string; name: string; color: string }
  createdAt: string
  updatedAt: string
}

export interface TasksResponse {
  tasks: Task[]
  total: number
  page: number
  limit: number
}

export interface CreateTaskInput {
  title: string
  description?: string
  priority?: Priority
  categoryId?: string
  scheduledAt?: string
  dueDate?: string
}

export interface UpdateTaskInput {
  title?: string
  description?: string | null
  priority?: Priority
  status?: TaskStatus
  categoryId?: string | null
  scheduledAt?: string | null
  dueDate?: string | null
}
