import React from 'react'
import { render, screen } from '@testing-library/react'
import { GoalCard } from '../GoalCard'

jest.mock('@/components/reactbits/SpotlightCard', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="spotlight-card">{children}</div>
  ),
}))

jest.mock('@/components/reactbits/StarBorder', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="star-border">{children}</div>
  ),
}))

const baseGoal = {
  id: '1',
  title: 'Morning workout',
  type: 'DAILY' as const,
  status: 'ACTIVE' as const,
  startDate: new Date().toISOString(),
  targetDate: new Date().toISOString(),
  isRecurring: false,
  habitIcon: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

describe('GoalCard', () => {
  it('renders goal title and type', () => {
    render(<GoalCard goal={baseGoal} />)
    expect(screen.getByText('Morning workout')).toBeInTheDocument()
    expect(screen.getByText('DAILY')).toBeInTheDocument()
  })

  it('shows progress when provided', () => {
    const goal = {
      ...baseGoal,
      id: '2',
      title: 'Read books',
      type: 'WEEKLY' as const,
    }
    const progress = { total: 4, done: 2, percentage: 50 }
    render(<GoalCard goal={goal} progress={progress} />)
    expect(screen.getByText(/50/)).toBeInTheDocument()
  })

  it('shows status badge', () => {
    render(<GoalCard goal={baseGoal} />)
    expect(screen.getByText('ACTIVE')).toBeInTheDocument()
  })

  it('shows delete button when onDelete provided', () => {
    const onDelete = jest.fn()
    render(<GoalCard goal={baseGoal} onDelete={onDelete} />)
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument()
  })
})

describe('GoalCard recurring features', () => {
  const recurringGoal = {
    ...baseGoal,
    isRecurring: true,
    habitIcon: '🏋️',
    targetDate: null,
  }

  it('shows recurring badge for recurring goal', () => {
    render(<GoalCard goal={recurringGoal} />)
    expect(screen.getByText(/🔁/)).toBeInTheDocument()
  })

  it('shows ⏳ Pending when habit not complete', () => {
    render(<GoalCard goal={recurringGoal} isHabitComplete={false} />)
    expect(screen.getByText(/pending/i)).toBeInTheDocument()
  })

  it('shows ✓ Complete when habit is complete', () => {
    render(<GoalCard goal={recurringGoal} isHabitComplete={true} />)
    expect(screen.getByText(/complete/i)).toBeInTheDocument()
  })

  it('shows streak count for recurring goals', () => {
    render(<GoalCard goal={recurringGoal} habitStreak={5} />)
    expect(screen.getByText(/5/)).toBeInTheDocument()
  })

  it('wraps recurring goal in SpotlightCard', () => {
    render(<GoalCard goal={recurringGoal} />)
    expect(screen.getByTestId('spotlight-card')).toBeInTheDocument()
  })

  it('wraps in StarBorder when habitStreak >= 3', () => {
    render(<GoalCard goal={recurringGoal} habitStreak={3} />)
    expect(screen.getByTestId('star-border')).toBeInTheDocument()
  })

  it('does not wrap in StarBorder when habitStreak < 3', () => {
    render(<GoalCard goal={recurringGoal} habitStreak={2} />)
    expect(screen.queryByTestId('star-border')).not.toBeInTheDocument()
  })
})
