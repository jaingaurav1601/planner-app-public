import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { remindersService } from '@/services/reminders.service'

export function useReminders(taskId?: string) {
  return useQuery({
    queryKey: ['reminders', taskId],
    queryFn: () => remindersService.getReminders(taskId),
  })
}

export function useCreateReminder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, remindAt }: { taskId: string; remindAt: string }) =>
      remindersService.createReminder(taskId, remindAt),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  })
}

export function useDeleteReminder(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => remindersService.deleteReminder(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders', taskId] }),
  })
}
