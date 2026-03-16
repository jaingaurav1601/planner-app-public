import { useQuery } from '@tanstack/react-query'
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
