import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { CategoryFilterBar } from '../CategoryFilterBar'
import * as useCategoriesModule from '@/hooks/useCategories'

// Mock hooks
jest.mock('@/hooks/useCategories')

// Mock ManageCategoriesModal
jest.mock('../ManageCategoriesModal', () => ({
  ManageCategoriesModal: ({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) =>
    open ? <div data-testid="manage-modal">ManageCategoriesModal<button onClick={() => onOpenChange(false)}>Close</button></div> : null,
}))

const mockUseCategories = useCategoriesModule.useCategories as jest.MockedFunction<typeof useCategoriesModule.useCategories>

const defaultCategories = [
  { id: 'cat-1', name: 'Work', color: '#6366f1' },
  { id: 'cat-2', name: 'Personal', color: '#10b981' },
]

function setupMocks({ categories = defaultCategories } = {}) {
  mockUseCategories.mockReturnValue({
    data: categories,
  } as unknown as ReturnType<typeof useCategoriesModule.useCategories>)
}

describe('CategoryFilterBar', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders "All" chip', () => {
    setupMocks()
    render(<CategoryFilterBar activeCategoryId={null} onCategoryChange={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'All' })).toBeInTheDocument()
  })

  it('renders a chip per category from useCategories', () => {
    setupMocks()
    render(<CategoryFilterBar activeCategoryId={null} onCategoryChange={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Work' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Personal' })).toBeInTheDocument()
  })

  it('"All" chip calls onCategoryChange(null)', () => {
    setupMocks()
    const onCategoryChange = jest.fn()
    render(<CategoryFilterBar activeCategoryId="cat-1" onCategoryChange={onCategoryChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(onCategoryChange).toHaveBeenCalledWith(null)
  })

  it('category chip calls onCategoryChange(cat.id) on first click (no active category)', () => {
    setupMocks()
    const onCategoryChange = jest.fn()
    render(<CategoryFilterBar activeCategoryId={null} onCategoryChange={onCategoryChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Work' }))
    expect(onCategoryChange).toHaveBeenCalledWith('cat-1')
  })

  it('clicking active category chip calls onCategoryChange(null) to deselect/toggle', () => {
    setupMocks()
    const onCategoryChange = jest.fn()
    render(<CategoryFilterBar activeCategoryId="cat-1" onCategoryChange={onCategoryChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Work' }))
    expect(onCategoryChange).toHaveBeenCalledWith(null)
  })

  it('"⚙️ Manage" button opens ManageCategoriesModal', () => {
    setupMocks()
    render(<CategoryFilterBar activeCategoryId={null} onCategoryChange={jest.fn()} />)
    expect(screen.queryByTestId('manage-modal')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /manage/i }))
    expect(screen.getByTestId('manage-modal')).toBeInTheDocument()
  })
})
