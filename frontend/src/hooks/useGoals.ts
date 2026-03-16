import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { goalsService } from '@/services/goals.service'

export function useGoals(params?: Record<string, string>) {
  return useQuery({
    queryKey: ['goals', params],
    queryFn: () => goalsService.getGoals(params),
  })
}

export function useTodayGoal() {
  return useQuery({
    queryKey: ['goals', 'today'],
    queryFn: () => goalsService.getTodayGoal(),
  })
}

export function useThisWeekGoal() {
  return useQuery({
    queryKey: ['goals', 'this-week'],
    queryFn: () => goalsService.getThisWeekGoal(),
  })
}

export function useCreateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: goalsService.createGoal,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
  })
}

export function useUpdateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string; title?: string; status?: string; targetDate?: string }) =>
      goalsService.updateGoal(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
  })
}

export function useDeleteGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: goalsService.deleteGoal,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
  })
}

export function useLinkTaskToGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ goalId, taskId }: { goalId: string; taskId: string }) =>
      goalsService.linkTask(goalId, taskId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
  })
}

export function useUnlinkTaskFromGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ goalId, taskId }: { goalId: string; taskId: string }) =>
      goalsService.unlinkTask(goalId, taskId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
  })
}
