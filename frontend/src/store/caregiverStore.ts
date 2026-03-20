import { create } from 'zustand'

interface ActingAsUser {
  id: string
  name: string
}

interface CaregiverState {
  /** The dependent being managed. null = acting as yourself (Me). NOT persisted to localStorage. */
  actingAs: ActingAsUser | null
  setActingAs: (user: ActingAsUser | null) => void
}

export const useCaregiverStore = create<CaregiverState>()((set) => ({
  actingAs: null,
  setActingAs: (user) => set({ actingAs: user }),
}))
