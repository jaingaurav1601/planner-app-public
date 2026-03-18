export interface Medicine {
  id: string
  name: string
  dosage: string | null
  times: string[]
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface DoseLogItem {
  id: string
  medicineId: string
  medicineName: string
  dosage: string | null
  scheduledAt: string
  status: 'PENDING' | 'TAKEN' | 'SKIPPED'
  loggedAt: string | null
}

export interface CreateMedicineInput {
  name: string
  dosage?: string
  times: string[]
}

export interface UpdateMedicineInput {
  name?: string
  dosage?: string | null
  times?: string[]
  active?: boolean
}
