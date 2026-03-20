'use client'
import { useCaregiverStore } from '@/store/caregiverStore'
import { useCaregiverLinks } from '@/hooks/useCaregivers'
import { useAuthStore } from '@/store/authStore'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChevronDown, Check } from 'lucide-react'

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function AccountSwitcher() {
  const { actingAs, setActingAs } = useCaregiverStore()
  const { data: links, isLoading } = useCaregiverLinks()
  const currentUser = useAuthStore.getState().user

  if (isLoading || !links) return null

  // "managing" = dependents the current user can switch to
  const activeLinks = links.managing.filter((link) => link.status === 'ACTIVE')
  if (activeLinks.length === 0) return null

  const displayName = actingAs ? actingAs.name : `Me (${currentUser?.name ?? ''})`
  const initials = actingAs
    ? getInitials(actingAs.name)
    : currentUser
    ? getInitials(currentUser.name)
    : 'Me'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-[#1a2235] hover:text-white transition-colors outline-none"
      >
        <span className="flex items-center justify-center w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-semibold flex-shrink-0">
          {initials}
        </span>
        <span className="flex-1 text-left truncate">{displayName}</span>
        <ChevronDown size={14} className="flex-shrink-0 text-slate-400" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-56 bg-[#0d1117] border border-[#1e2d40] text-white"
        align="start"
      >
        <DropdownMenuLabel className="text-xs text-slate-400 font-normal">
          Switch account
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-[#1e2d40]" />
        {/* Me option */}
        <DropdownMenuItem
          className="gap-2 cursor-pointer hover:bg-[#1a2235] focus:bg-[#1a2235]"
          onClick={() => setActingAs(null)}
        >
          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-semibold flex-shrink-0">
            {currentUser ? getInitials(currentUser.name) : 'Me'}
          </span>
          <span className="flex-1 truncate">Me ({currentUser?.name ?? ''})</span>
          {actingAs === null && <Check size={14} className="text-indigo-400" />}
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-[#1e2d40]" />
        {/* Active dependents */}
        {activeLinks.map((link) => (
          <DropdownMenuItem
            key={link.id}
            className="gap-2 cursor-pointer hover:bg-[#1a2235] focus:bg-[#1a2235]"
            onClick={() =>
              link.dependent &&
              setActingAs({ id: link.dependent.id, name: link.dependent.name })
            }
          >
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-600 text-white text-xs font-semibold flex-shrink-0">
              {link.dependent ? getInitials(link.dependent.name) : '?'}
            </span>
            <span className="flex-1 truncate">{link.dependent?.name ?? 'Unknown'}</span>
            {actingAs?.id === link.dependent?.id && (
              <Check size={14} className="text-indigo-400" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
