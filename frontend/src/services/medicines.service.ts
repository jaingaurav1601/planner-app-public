import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'
import type { Medicine, DoseLogItem, CreateMedicineInput, UpdateMedicineInput } from '@/types/medicine.types'

export const medicinesService = {
  getMedicines: async () => {
    const { data } = await api.get<ApiResponse<{ medicines: Medicine[] }>>('/api/medicines')
    return data.data
  },

  createMedicine: async (input: CreateMedicineInput) => {
    const { data } = await api.post<ApiResponse<{ medicine: Medicine }>>('/api/medicines', input)
    return data.data
  },

  updateMedicine: async (id: string, input: UpdateMedicineInput) => {
    const { data } = await api.patch<ApiResponse<{ medicine: Medicine }>>(`/api/medicines/${id}`, input)
    return data.data
  },

  deleteMedicine: async (id: string) => {
    await api.delete(`/api/medicines/${id}`)
  },

  getTodayDoses: async () => {
    const { data } = await api.get<ApiResponse<{ doses: DoseLogItem[] }>>('/api/medicines/doses/today')
    return data.data
  },

  logDose: async (id: string, status: 'TAKEN' | 'SKIPPED') => {
    const { data } = await api.patch<ApiResponse<{ dose: DoseLogItem }>>(`/api/medicines/doses/${id}`, { status })
    return data.data
  },
}
