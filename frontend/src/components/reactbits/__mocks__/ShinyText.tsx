// Test mock for ShinyText — renders children as-is
import { ReactNode } from 'react'
export default function ShinyText({ children, className = '' }: { children: ReactNode; className?: string; [key: string]: unknown }) {
  return <span className={className}>{children}</span>
}
