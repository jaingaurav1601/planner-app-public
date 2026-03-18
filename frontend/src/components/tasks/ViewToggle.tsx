'use client'

import React from 'react'
import { Button } from '@/components/ui/button'

interface ViewToggleProps {
  view: 'list' | 'board'
  onChange: (view: 'list' | 'board') => void
}

export function ViewToggle({ view, onChange }: ViewToggleProps) {
  return (
    <div className="flex items-center gap-1 bg-[#0d1420] rounded-lg p-1 border border-[#1e2d40]">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onChange('list')}
        className={`px-3 py-1.5 h-auto text-xs ${
          view === 'list'
            ? 'bg-[#1e2d40] text-white'
            : 'text-muted-foreground hover:text-white'
        }`}
        aria-label="List view"
        aria-pressed={view === 'list'}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1.5"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
        List
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onChange('board')}
        className={`px-3 py-1.5 h-auto text-xs ${
          view === 'board'
            ? 'bg-[#1e2d40] text-white'
            : 'text-muted-foreground hover:text-white'
        }`}
        aria-label="Board view"
        aria-pressed={view === 'board'}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1.5"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>
        Board
      </Button>
    </div>
  )
}
