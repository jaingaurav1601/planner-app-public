'use client'
import { GuestGuard } from '@/components/auth/GuestGuard'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <GuestGuard>
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-4">
        {children}
      </div>
    </GuestGuard>
  )
}
