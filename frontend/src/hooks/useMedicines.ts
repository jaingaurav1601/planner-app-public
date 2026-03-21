import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { medicinesService } from '@/services/medicines.service'
import type { CreateMedicineInput, UpdateMedicineInput, DoseLogItem } from '@/types/medicine.types'

export function useMedicines() {
  return useQuery({
    queryKey: ['medicines'],
    queryFn: () => medicinesService.getMedicines(),
  })
}

export function useCreateMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateMedicineInput) => medicinesService.createMedicine(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medicines'] })
      queryClient.invalidateQueries({ queryKey: ['doses', 'today'] })
    },
  })
}

export function useUpdateMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMedicineInput }) =>
      medicinesService.updateMedicine(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['medicines'] }),
  })
}

export function useDeleteMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => medicinesService.deleteMedicine(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['medicines'] }),
  })
}

export function useTodayDoses() {
  return useQuery({
    queryKey: ['doses', 'today'],
    queryFn: () => medicinesService.getTodayDoses(),
  })
}

export function useLogDose() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'TAKEN' | 'SKIPPED' }) =>
      medicinesService.logDose(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ['doses', 'today'] })
      const prevData = queryClient.getQueryData<{ doses: DoseLogItem[] }>(['doses', 'today'])
      queryClient.setQueryData(['doses', 'today'], (old: unknown) => {
        const oldData = old as { doses: DoseLogItem[] } | undefined
        if (!oldData?.doses) return old
        return {
          ...oldData,
          doses: oldData.doses.map((d) =>
            d.id === id
              ? { ...d, status, loggedAt: new Date().toISOString() }
              : d
          ),
        }
      })
      return { prevData }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevData) {
        queryClient.setQueryData(['doses', 'today'], ctx.prevData)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['doses', 'today'] })
    },
  })
}
