import { useQuery } from '@tanstack/react-query'
import { format, subDays } from 'date-fns'
import { analyticsService } from '@/services/analytics.service'

export function useAnalyticsSummary() {
  return useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getAnalyticsSummary(),
  })
}

export function useCompletionRate(startDate: string, endDate: string) {
  return useQuery({
    queryKey: ['analytics', 'completion-rate', startDate, endDate],
    queryFn: () => analyticsService.getCompletionRate({ startDate, endDate }),
  })
}

export function useStreakHistory(days = 30) {
  return useQuery({
    queryKey: ['analytics', 'streak-history', days],
    queryFn: () => analyticsService.getStreakHistory(days),
  })
}

export function useGoalCompletion(params?: { type?: string; startDate?: string; endDate?: string }) {
  return useQuery({
    queryKey: ['analytics', 'goal-completion', params],
    queryFn: () => analyticsService.getGoalCompletion(params),
  })
}

export function useProductivityByCategory(params?: { startDate?: string; endDate?: string }) {
  return useQuery({
    queryKey: ['analytics', 'productivity-by-category', params],
    queryFn: () => analyticsService.getProductivityByCategory(params),
  })
}

export function useHabitAnalytics(goalId: string) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const twentyNineDaysAgo = format(subDays(new Date(), 29), 'yyyy-MM-dd')
  return useQuery({
    queryKey: ['habit-analytics', goalId, twentyNineDaysAgo, today],
    queryFn: () => analyticsService.getHabitAnalytics(goalId, twentyNineDaysAgo, today),
    enabled: !!goalId,
  })
}
