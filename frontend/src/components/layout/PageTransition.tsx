'use client'

import React from 'react'
import { usePathname } from 'next/navigation'

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div
      key={pathname}
      className="animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out h-full"
    >
      {children}
    </div>
  )
}
