'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, CheckSquare, Target, BarChart3, Settings, Pill, Trophy, Users, FolderKanban } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AccountSwitcher } from '@/components/caregiver/AccountSwitcher'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/goals', label: 'Goals', icon: Target },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/profile', label: 'Profile', icon: Trophy },
  { href: '/medicines', label: 'Medicines', icon: Pill },
  { href: '/caregivers', label: 'Family', icon: Users },
  { href: '/projects', label: 'Projects', icon: FolderKanban },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="hidden md:flex w-60 min-h-screen bg-[#0d1117] border-r border-[#1e2d40] text-white flex-col">
      <div className="p-6 border-b border-[#1e2d40]">
        <h1 className="text-xl font-semibold tracking-tight text-indigo-400" style={{ fontFamily: "'Syne', sans-serif" }}>Planner App</h1>
        <p className="text-xs text-slate-400 mt-1">Stay on track</p>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
              pathname === href || pathname.startsWith(href + '/')
                ? 'bg-indigo-600 text-white'
                : 'text-slate-300 hover:bg-[#1a2235] hover:text-white'
            )}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-[#1e2d40]">
        <AccountSwitcher />
      </div>
    </aside>
  )
}
