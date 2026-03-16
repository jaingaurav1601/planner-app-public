'use client'
import { GuestGuard } from '@/components/auth/GuestGuard'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <GuestGuard>
      <div className="min-h-screen flex items-center justify-center bg-[#0a0f1e] p-4">
        {children}
      </div>
    </GuestGuard>
  )
}
