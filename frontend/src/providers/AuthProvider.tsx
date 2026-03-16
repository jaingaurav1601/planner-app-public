'use client'
import { useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { accessToken } = useAuthStore()

  useEffect(() => {
    // Sync localStorage with store on mount (handles SSR hydration)
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('accessToken')
      if (token && !accessToken) {
        // Token exists in localStorage but not in store — already handled by persist middleware
      }
    }
  }, [])

  return <>{children}</>
}
