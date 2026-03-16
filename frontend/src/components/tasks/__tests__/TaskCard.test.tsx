import { render, screen } from '@testing-library/react'
import TaskCard from '../TaskCard'

// Mock the hooks used by child components
jest.mock('@/hooks/useTasks', () => ({
  useCompleteTask: () => ({ mutate: jest.fn(), isPending: false }),
  useDeleteTask: () => ({ mutate: jest.fn(), isPending: false }),
}))

describe('TaskCard', () => {
  it('shows task title and priority', () => {
    const task = {
      id: '1',
      title: 'Buy groceries',
      priority: 'HIGH' as const,
      status: 'TODO' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    render(<TaskCard task={task} />)
    expect(screen.getByText('Buy groceries')).toBeInTheDocument()
    expect(screen.getByText('HIGH')).toBeInTheDocument()
  })

  it('shows DONE status visually when completed', () => {
    const task = {
      id: '1',
      title: 'Done task',
      priority: 'LOW' as const,
      status: 'DONE' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    render(<TaskCard task={task} />)
    expect(screen.getByText('Done task')).toBeInTheDocument()
    // The title should have line-through class
    const titleEl = screen.getByText('Done task')
    expect(titleEl.className).toMatch(/line-through/)
  })

  it('renders description when provided', () => {
    const task = {
      id: '2',
      title: 'Write tests',
      description: 'TDD approach',
      priority: 'MEDIUM' as const,
      status: 'TODO' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    render(<TaskCard task={task} />)
    expect(screen.getByText('TDD approach')).toBeInTheDocument()
  })
})
