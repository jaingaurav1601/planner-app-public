import { api } from '@/lib/api'

export interface CaregiverLink {
  id: string
  dependent?: { id: string; name: string; email: string }
  caregiver?: { id: string; name: string; email: string }
  status: string
}

export interface PendingInvite {
  id: string
  email: string
  expiresAt: string
  createdAt: string
}

export interface LinksResponse {
  managing: CaregiverLink[]
  managedBy: CaregiverLink[]
  pendingInvites: PendingInvite[]
}

export const caregiversService = {
  sendInvite: async (email: string): Promise<void> => {
    await api.post('/api/caregivers/invite', { email })
  },

  acceptInvite: async (token: string): Promise<void> => {
    await api.post(`/api/caregivers/accept/${token}`)
  },

  getLinks: async (): Promise<LinksResponse> => {
    const { data } = await api.get<{ data: LinksResponse }>('/api/caregivers/links')
    return data.data
  },

  revokeLink: async (linkId: string): Promise<void> => {
    await api.delete(`/api/caregivers/links/${linkId}`)
  },
}
