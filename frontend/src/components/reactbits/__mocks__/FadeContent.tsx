// Test mock for FadeContent — renders children as-is
import { ReactNode } from 'react'
export default function FadeContent({ children, className = '' }: { children: ReactNode; className?: string; [key: string]: unknown }) {
  return <div className={className}>{children}</div>
}
