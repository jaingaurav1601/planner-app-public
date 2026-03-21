import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { streaksService } from '@/services/streaks.service'

export function useStreaks() {
  return useQuery({
    queryKey: ['streaks'],
    queryFn: () => streaksService.getStreaks(),
  })
}

export function useApplyFreeze() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => streaksService.applyFreeze(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['streaks'] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Freeze applied! Your streak is protected.')
    },
  })
}
