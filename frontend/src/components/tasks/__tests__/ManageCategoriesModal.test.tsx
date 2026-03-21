import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ManageCategoriesModal } from '../ManageCategoriesModal'
import * as useCategoriesModule from '@/hooks/useCategories'

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}))

// Mock the hooks
jest.mock('@/hooks/useCategories')

const mockUseCategories = useCategoriesModule.useCategories as jest.MockedFunction<typeof useCategoriesModule.useCategories>
const mockUseCreateCategory = useCategoriesModule.useCreateCategory as jest.MockedFunction<typeof useCategoriesModule.useCreateCategory>
const mockUseDeleteCategory = useCategoriesModule.useDeleteCategory as jest.MockedFunction<typeof useCategoriesModule.useDeleteCategory>

const defaultCategories = [
  { id: 'cat-1', name: 'Work', color: '#6366f1' },
  { id: 'cat-2', name: 'Personal', color: '#10b981' },
]

function setupMocks({
  categories = defaultCategories,
  createMutateAsync = jest.fn().mockResolvedValue({}),
  deleteMutateAsync = jest.fn().mockResolvedValue({}),
  createIsPending = false,
  deleteIsPending = false,
} = {}) {
  mockUseCategories.mockReturnValue({
    data: categories,
  } as unknown as ReturnType<typeof useCategoriesModule.useCategories>)

  mockUseCreateCategory.mockReturnValue({
    mutateAsync: createMutateAsync,
    isPending: createIsPending,
  } as unknown as ReturnType<typeof useCategoriesModule.useCreateCategory>)

  mockUseDeleteCategory.mockReturnValue({
    mutateAsync: deleteMutateAsync,
    isPending: deleteIsPending,
  } as unknown as ReturnType<typeof useCategoriesModule.useDeleteCategory>)

  return { createMutateAsync, deleteMutateAsync }
}

describe('ManageCategoriesModal', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders the dialog when open={true}', () => {
    setupMocks()
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)
    expect(screen.getByText('Manage Categories')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Category name')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /add/i })).toBeInTheDocument()
  })

  it('does not render dialog content when open={false}', () => {
    setupMocks()
    render(<ManageCategoriesModal open={false} onOpenChange={jest.fn()} />)
    expect(screen.queryByText('Manage Categories')).not.toBeInTheDocument()
  })

  it('"Add" button is disabled when name is empty', () => {
    setupMocks()
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)
    const addButton = screen.getByRole('button', { name: /add/i })
    expect(addButton).toBeDisabled()
  })

  it('"Add" button is enabled when name is non-empty', () => {
    setupMocks()
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Category name'), {
      target: { value: 'Health' },
    })
    const addButton = screen.getByRole('button', { name: /add/i })
    expect(addButton).not.toBeDisabled()
  })

  it('calls createCategory.mutateAsync with name and color on Add click', async () => {
    const { createMutateAsync } = setupMocks()
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('Category name'), {
      target: { value: 'Health' },
    })
    fireEvent.click(screen.getByRole('button', { name: /add/i }))

    await waitFor(() => {
      expect(createMutateAsync).toHaveBeenCalledWith({
        name: 'Health',
        color: '#6366f1', // default first color in palette
      })
    })
  })

  it('shows inline error when createCategory.mutateAsync rejects with a message', async () => {
    const errorMutateAsync = jest.fn().mockRejectedValue({
      response: { data: { message: 'Category already exists' } },
    })
    setupMocks({ createMutateAsync: errorMutateAsync })
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('Category name'), {
      target: { value: 'Work' },
    })
    fireEvent.click(screen.getByRole('button', { name: /add/i }))

    await waitFor(() => {
      expect(screen.getByText('Category already exists')).toBeInTheDocument()
    })
  })

  it('shows fallback error message when createCategory.mutateAsync rejects without message', async () => {
    const errorMutateAsync = jest.fn().mockRejectedValue(new Error('Network error'))
    setupMocks({ createMutateAsync: errorMutateAsync })
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('Category name'), {
      target: { value: 'Work' },
    })
    fireEvent.click(screen.getByRole('button', { name: /add/i }))

    await waitFor(() => {
      expect(screen.getByText('Failed to create category')).toBeInTheDocument()
    })
  })

  it('calls deleteCategory.mutateAsync with id when ✕ is clicked', async () => {
    const { deleteMutateAsync } = setupMocks()
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)

    const deleteButtons = screen.getAllByRole('button', { name: '✕' })
    fireEvent.click(deleteButtons[0])

    await waitFor(() => {
      expect(deleteMutateAsync).toHaveBeenCalledWith('cat-1')
    })
  })

  it('shows "No categories yet" when categories list is empty', () => {
    setupMocks({ categories: [] })
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)
    expect(screen.getByText('No categories yet')).toBeInTheDocument()
  })

  it('renders existing categories with names and delete buttons', () => {
    setupMocks()
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)
    expect(screen.getByText('Work')).toBeInTheDocument()
    expect(screen.getByText('Personal')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: '✕' })).toHaveLength(2)
  })

  it('clears name input after successful creation', async () => {
    setupMocks()
    render(<ManageCategoriesModal open={true} onOpenChange={jest.fn()} />)

    const input = screen.getByPlaceholderText('Category name')
    fireEvent.change(input, { target: { value: 'Health' } })
    fireEvent.click(screen.getByRole('button', { name: /add/i }))

    await waitFor(() => {
      expect(input).toHaveValue('')
    })
  })
})
