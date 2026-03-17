import React from 'react'
import { render, screen } from '@testing-library/react'
import { GoalCard } from '../GoalCard'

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
