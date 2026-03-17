import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { habitsService } from '@/services/habits.service'
import { tasksService } from '@/services/tasks.service'
import { toast } from 'sonner'
import type { TodayHabit } from '@/types/goal.types'

export function useTodayHabits() {
  return useQuery({
    queryKey: ['habits', 'today'],
    queryFn: habitsService.getTodayHabits,
  })
}

export function useCompleteHabit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (taskId: string) => tasksService.completeTask(taskId),
    onMutate: async (taskId) => {
      await qc.cancelQueries({ queryKey: ['habits', 'today'] })
      const prev = qc.getQueryData<TodayHabit[]>(['habits', 'today'])
      qc.setQueryData(['habits', 'today'], (old: TodayHabit[] | undefined) =>
        old?.map((h) => h.taskId === taskId ? { ...h, isCompleted: true, status: 'DONE' } : h)
      )
      return { prev }
    },
    onError: (_err: unknown, _taskId: string, ctx: { prev: TodayHabit[] | undefined } | undefined) => {
      if (ctx?.prev) qc.setQueryData(['habits', 'today'], ctx.prev)
      toast.error('Failed to complete habit — please try again')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['habits', 'today'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
