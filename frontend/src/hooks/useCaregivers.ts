import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { caregiversService } from '@/services/caregivers.service'
import { toast } from 'sonner'

export function useCaregiverLinks() {
  return useQuery({
    queryKey: ['caregiver-links'],
    queryFn: caregiversService.getLinks,
    staleTime: 30000,
  })
}

export function useSendCaregiverInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (email: string) => caregiversService.sendInvite(email),
    onSuccess: () => {
      toast.success('Invite sent')
      queryClient.invalidateQueries({ queryKey: ['caregiver-links'] })
    },
    onError: () => toast.error('Failed to send invite'),
  })
}

export function useAcceptCaregiverInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (token: string) => caregiversService.acceptInvite(token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['caregiver-links'] })
    },
  })
}

export function useRevokeCaregiverLink() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (linkId: string) => caregiversService.revokeLink(linkId),
    onSuccess: () => {
      toast.success('Link revoked')
      queryClient.invalidateQueries({ queryKey: ['caregiver-links'] })
    },
    onError: () => toast.error('Failed to revoke link'),
  })
}
