'use client'
import { useCaregiverStore } from '@/store/caregiverStore'
import { Button } from '@/components/ui/button'

export function ActingAsBanner() {
  const { actingAs, setActingAs } = useCaregiverStore()

  if (!actingAs) return null

  return (
    <div className="w-full bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 flex items-center justify-between gap-4">
      <span className="text-amber-400 text-sm">
        Managing <span className="font-semibold">{actingAs.name}</span>&apos;s account
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 h-7 px-2 text-xs"
        onClick={() => setActingAs(null)}
      >
        Back to my account
      </Button>
    </div>
  )
}
