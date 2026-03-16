import { useQuery } from '@tanstack/react-query'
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

export function useGoalCompletion(params?: { type?: string }) {
  return useQuery({
    queryKey: ['analytics', 'goal-completion', params],
    queryFn: () => analyticsService.getGoalCompletion(params),
  })
}

export function useProductivityByCategory() {
  return useQuery({
    queryKey: ['analytics', 'productivity-by-category'],
    queryFn: () => analyticsService.getProductivityByCategory(),
  })
}
