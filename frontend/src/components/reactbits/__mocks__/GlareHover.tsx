// Test mock for GlareHover — renders children as-is
import { ReactNode } from 'react'
export default function GlareHover({ children, className = '' }: { children: ReactNode; className?: string; [key: string]: unknown }) {
  return <div className={className}>{children}</div>
}
