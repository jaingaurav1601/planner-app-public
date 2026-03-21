import { render, screen } from '@testing-library/react'
import TaskCard from '../TaskCard'

// Mock hooks used by child components
jest.mock('@/hooks/useTasks', () => ({
  useCompleteTask: () => ({ mutate: jest.fn(), isPending: false }),
  useDeleteTask: () => ({ mutate: jest.fn(), isPending: false }),
}))

const baseTask = {
  id: 'task-1',
  title: 'Test task',
  priority: 'MEDIUM' as const,
  status: 'TODO' as const,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

describe('TaskCard - category badge', () => {
  it('renders the category badge when task.category is set', () => {
    const task = {
      ...baseTask,
      category: { id: 'cat-1', name: 'Work', color: '#4f46e5' },
    }
    render(<TaskCard task={task} />)
    expect(screen.getByText('Work')).toBeInTheDocument()
  })

  it('applies task.category.color as backgroundColor on the badge', () => {
    const task = {
      ...baseTask,
      category: { id: 'cat-1', name: 'Work', color: '#4f46e5' },
    }
    render(<TaskCard task={task} />)
    const badge = screen.getByText('Work')
    expect(badge).toHaveStyle({ backgroundColor: '#4f46e5' })
  })

  it('shows the category name inside the badge', () => {
    const task = {
      ...baseTask,
      category: { id: 'cat-2', name: 'Personal', color: '#10b981' },
    }
    render(<TaskCard task={task} />)
    expect(screen.getByText('Personal')).toBeInTheDocument()
  })

  it('does not render any category badge when task.category is undefined', () => {
    render(<TaskCard task={baseTask} />)
    // No element with role / text that belongs to a category badge
    expect(screen.queryByTestId('category-badge')).not.toBeInTheDocument()
    // Also ensure no stray pill-shaped elements with inline background color appear
    // (we can assert by checking there is no element matching known category names)
    expect(screen.queryByText('Work')).not.toBeInTheDocument()
    expect(screen.queryByText('Personal')).not.toBeInTheDocument()
  })
})
