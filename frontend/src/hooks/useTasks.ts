import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tasksService } from '@/services/tasks.service'
import type { CreateTaskInput, UpdateTaskInput } from '@/types/task.types'

export function useTasks(params?: Record<string, string>) {
  return useQuery({
    queryKey: ['tasks', params],
    queryFn: () => tasksService.getTasks(params),
  })
}

export function useTodayTasks() {
  return useQuery({
    queryKey: ['tasks', 'today'],
    queryFn: () => tasksService.getTodayTasks(),
  })
}

export function useCompleteTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: tasksService.completeTask,
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] })
      const prevEntries = queryClient.getQueriesData<{ tasks?: Array<{ id: string; status: string }> }>({ queryKey: ['tasks'] })
      queryClient.setQueriesData({ queryKey: ['tasks'] }, (old: unknown) => {
        const oldData = old as { tasks?: Array<{ id: string; status: string }> } | undefined
        if (!oldData?.tasks) return old
        return {
          ...oldData,
          tasks: oldData.tasks.map((t) =>
            t.id === taskId ? { ...t, status: 'DONE' } : t
          ),
        }
      })
      return { prevEntries }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prevEntries) {
        ctx.prevEntries.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['streaks'] })
    },
  })
}

export function useCreateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTaskInput) => tasksService.createTask(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  })
}

export function useDeleteTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => tasksService.deleteTask(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  })
}

export function useUpdateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTaskInput }) =>
      tasksService.updateTask(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] })
      const prevEntries = queryClient.getQueriesData<{ tasks?: Array<{ id: string }> }>({
        queryKey: ['tasks'],
      })
      queryClient.setQueriesData({ queryKey: ['tasks'] }, (old: unknown) => {
        const oldData = old as { tasks?: Array<Record<string, unknown>> } | undefined
        if (!oldData?.tasks) return old
        return {
          ...oldData,
          tasks: oldData.tasks.map((t) => (t.id === id ? { ...t, ...data } : t)),
        }
      })
      return { prevEntries }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevEntries) {
        ctx.prevEntries.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })
}
