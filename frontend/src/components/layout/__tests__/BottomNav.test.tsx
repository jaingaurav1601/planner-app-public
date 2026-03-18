import React from 'react'
import { render, screen } from '@testing-library/react'

// Mock usePathname
jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}))

// Mock next/link
jest.mock('next/link', () => {
  return function Link({ children, href, 'aria-label': ariaLabel, className }: { children: React.ReactNode; href: string; 'aria-label'?: string; className?: string }) {
    return <a href={href} aria-label={ariaLabel} className={className}>{children}</a>
  }
})

import { BottomNav } from '../BottomNav'

describe('BottomNav', () => {
  it('renders all 6 nav tabs', () => {
    render(<BottomNav />)
    expect(screen.getByLabelText('Dashboard')).toBeInTheDocument()
    expect(screen.getByLabelText('Tasks')).toBeInTheDocument()
    expect(screen.getByLabelText('Goals')).toBeInTheDocument()
    expect(screen.getByLabelText('Analytics')).toBeInTheDocument()
    expect(screen.getByLabelText('Medicines')).toBeInTheDocument()
    expect(screen.getByLabelText('Settings')).toBeInTheDocument()
  })

  it('marks the active tab with indigo color class', () => {
    render(<BottomNav />)
    const dashboardLink = screen.getByLabelText('Dashboard').closest('a')
    expect(dashboardLink).toHaveClass('text-indigo-400')
  })

  it('inactive tabs have slate color class', () => {
    render(<BottomNav />)
    const tasksLink = screen.getByLabelText('Tasks').closest('a')
    expect(tasksLink).toHaveClass('text-slate-500')
  })
})
