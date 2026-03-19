import { useQuery } from '@tanstack/react-query'
import { gamificationService } from '@/services/gamification.service'

export function useProfile() {
  return useQuery({
    queryKey: ['gamification', 'profile'],
    queryFn: gamificationService.getProfile,
  })
}

export function useWeeklyComparison() {
  return useQuery({
    queryKey: ['gamification', 'weekly-comparison'],
    queryFn: gamificationService.getWeeklyComparison,
  })
}

export function useXPHistory(limit = 20) {
  return useQuery({
    queryKey: ['gamification', 'xp-history', limit],
    queryFn: () => gamificationService.getXPHistory(limit),
  })
}
