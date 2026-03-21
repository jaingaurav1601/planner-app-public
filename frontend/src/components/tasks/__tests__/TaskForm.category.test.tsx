import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { TaskForm } from '../TaskForm'
import * as useCategoriesModule from '@/hooks/useCategories'
import * as useTasksModule from '@/hooks/useTasks'

// Mock hooks
jest.mock('@/hooks/useCategories')
jest.mock('@/hooks/useTasks')

// Mock Dialog to render children directly (avoids Radix portal issues in jsdom)
jest.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dialog-content">{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

const mockUseCategories = useCategoriesModule.useCategories as jest.MockedFunction<
  typeof useCategoriesModule.useCategories
>

const defaultMutate = jest.fn()

function setupTaskMocks() {
  ;(useTasksModule.useCreateTask as jest.Mock).mockReturnValue({
    mutate: defaultMutate,
    isPending: false,
  })
  ;(useTasksModule.useUpdateTask as jest.Mock).mockReturnValue({
    mutate: defaultMutate,
    isPending: false,
  })
}

const sampleCategories = [
  { id: 'cat-1', name: 'Work', color: '#6366f1' },
  { id: 'cat-2', name: 'Personal', color: '#10b981' },
]

function setupCategories(categories = sampleCategories) {
  mockUseCategories.mockReturnValue({
    data: categories,
  } as unknown as ReturnType<typeof useCategoriesModule.useCategories>)
}

function renderForm(props: Partial<React.ComponentProps<typeof TaskForm>> = {}) {
  return render(
    <TaskForm
      open={true}
      onOpenChange={jest.fn()}
      {...props}
    />
  )
}

describe('TaskForm — category chip picker', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    setupTaskMocks()
  })

  it('renders category chips when categories exist', () => {
    setupCategories()
    renderForm()
    expect(screen.getByRole('button', { name: 'Work' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Personal' })).toBeInTheDocument()
  })

  it('"none" chip always renders when categories exist', () => {
    setupCategories()
    renderForm()
    expect(screen.getByRole('button', { name: 'none' })).toBeInTheDocument()
  })

  it('shows "No categories yet" message when categories list is empty', () => {
    setupCategories([])
    renderForm()
    expect(screen.getByText(/No categories yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'none' })).not.toBeInTheDocument()
  })

  it('clicking a category chip gives it a white border (selected state)', () => {
    setupCategories()
    renderForm()
    const workChip = screen.getByRole('button', { name: 'Work' })
    // Before click: not selected (borderColor transparent)
    expect(workChip).toHaveStyle({ borderColor: 'transparent' })

    fireEvent.click(workChip)

    // After click: selected (borderColor white)
    expect(workChip).toHaveStyle({ borderColor: 'white' })
  })

  it('clicking the selected chip deselects it (returns borderColor to transparent)', () => {
    setupCategories()
    renderForm()
    const workChip = screen.getByRole('button', { name: 'Work' })

    // Select it
    fireEvent.click(workChip)
    expect(workChip).toHaveStyle({ borderColor: 'white' })

    // Deselect by clicking again
    fireEvent.click(workChip)
    expect(workChip).toHaveStyle({ borderColor: 'transparent' })
  })

  it('"none" chip has white border ring when no category is selected (initial state)', () => {
    setupCategories()
    renderForm()
    const noneChip = screen.getByRole('button', { name: 'none' })
    // No category selected by default → none chip has white border
    expect(noneChip).toHaveStyle({ borderColor: 'white' })
  })

  it('clicking "none" chip deselects any selected category', () => {
    setupCategories()
    renderForm()
    const workChip = screen.getByRole('button', { name: 'Work' })
    const noneChip = screen.getByRole('button', { name: 'none' })

    // Select Work
    fireEvent.click(workChip)
    expect(workChip).toHaveStyle({ borderColor: 'white' })

    // Click none to deselect
    fireEvent.click(noneChip)
    expect(workChip).toHaveStyle({ borderColor: 'transparent' })
    expect(noneChip).toHaveStyle({ borderColor: 'white' })
  })

  it('pre-selects the correct chip when editing a task with a category', () => {
    setupCategories()
    const initialTask = {
      id: 'task-1',
      title: 'My task',
      status: 'TODO' as const,
      priority: 'MEDIUM' as const,
      categoryId: 'cat-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    renderForm({ initialTask })

    const workChip = screen.getByRole('button', { name: 'Work' })
    const personalChip = screen.getByRole('button', { name: 'Personal' })
    const noneChip = screen.getByRole('button', { name: 'none' })

    // Work (cat-1) should be selected
    expect(workChip).toHaveStyle({ borderColor: 'white' })
    // Personal and none should not be selected
    expect(personalChip).toHaveStyle({ borderColor: 'transparent' })
    expect(noneChip).not.toHaveStyle({ borderColor: 'white' })
  })
})
