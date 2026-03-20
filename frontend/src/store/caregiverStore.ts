import { create } from 'zustand'
import { useAuthStore } from './authStore'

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

// Clear actingAs whenever the user logs out (accessToken becomes null)
useAuthStore.subscribe((state, prev) => {
  if (prev.accessToken && !state.accessToken) {
    useCaregiverStore.getState().setActingAs(null)
  }
})
