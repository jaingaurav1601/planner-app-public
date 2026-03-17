import { render, screen } from '@testing-library/react'
import GoalProgressCard from '../GoalProgressCard'

// Mock @base-ui/react/progress since it may not work in jsdom
jest.mock('@base-ui/react/progress', () => ({
  Progress: {
    Root: ({ children, value, ...props }: React.ComponentProps<'div'> & { value?: number }) => (
      <div data-testid="progress-root" data-value={value} {...props}>{children}</div>
    ),
    Track: ({ children, ...props }: React.ComponentProps<'div'>) => (
      <div data-testid="progress-track" {...props}>{children}</div>
    ),
    Indicator: ({ ...props }: React.ComponentProps<'div'>) => (
      <div data-testid="progress-indicator" {...props} />
    ),
    Label: ({ children, ...props }: React.ComponentProps<'label'>) => (
      <label data-testid="progress-label" {...props}>{children}</label>
    ),
    Value: ({ children, ...props }: React.ComponentProps<'span'>) => (
      <span data-testid="progress-value" {...props}>{children}</span>
    ),
  },
}))

describe('GoalProgressCard', () => {
  it('shows goal title and progress percentage', () => {
    const goal = {
      id: '1',
      title: 'Daily Goal',
      type: 'DAILY' as const,
      status: 'ACTIVE' as const,
      startDate: new Date().toISOString(),
      targetDate: new Date().toISOString(),
      isRecurring: false,
      habitIcon: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const progress = { total: 5, done: 3, percentage: 60 }
    render(<GoalProgressCard goal={goal} progress={progress} />)
    expect(screen.getByText('Daily Goal')).toBeInTheDocument()
    expect(screen.getByText(/60/)).toBeInTheDocument()
  })

  it('renders without goal (loading/empty state)', () => {
    render(<GoalProgressCard goal={null} progress={null} />)
    expect(screen.getByText(/no goal/i)).toBeInTheDocument()
  })
})
