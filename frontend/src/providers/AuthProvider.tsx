'use client'
import { useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'
import { getMe } from '@/services/auth.service'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, logout } = useAuthStore(s => ({ isAuthenticated: s.isAuthenticated, logout: s.logout }))

  useEffect(() => {
    if (!isAuthenticated) return
    getMe().catch(() => logout())
  }, [isAuthenticated, logout])

  return <>{children}</>
}
