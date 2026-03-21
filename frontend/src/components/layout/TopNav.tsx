'use client'
import { LogOut, User } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useAuthStore } from '@/store/authStore'
import { logout } from '@/services/auth.service'
import { NotificationDropdown } from './NotificationDropdown'
import { AccountSwitcher } from '@/components/caregiver/AccountSwitcher'

export function TopNav() {
  const router = useRouter()
  const { user, refreshToken, logout: logoutStore } = useAuthStore()

  const handleLogout = async () => {
    try {
      if (refreshToken) await logout(refreshToken)
    } catch {}
    logoutStore()
    router.push('/login')
  }

  return (
    <header className="h-16 border-b bg-[#0d1117] border-[#1e2d40] flex items-center justify-between px-6">
      <div className="w-48"><AccountSwitcher /></div>
      <div className="flex items-center gap-3">
        <NotificationDropdown />
        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors outline-none">
            <User size={18} />
            <span className="text-sm truncate max-w-[120px]">{user?.name ?? 'User'}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="text-sm text-muted-foreground">
              {user?.email}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-red-600">
              <LogOut size={16} className="mr-2" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
