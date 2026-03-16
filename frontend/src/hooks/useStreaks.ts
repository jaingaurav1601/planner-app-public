import { useQuery } from '@tanstack/react-query'
import { streaksService } from '@/services/streaks.service'

export function useStreaks() {
  return useQuery({
    queryKey: ['streaks'],
    queryFn: () => streaksService.getStreaks(),
  })
}
