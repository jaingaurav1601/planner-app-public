import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import StreakWidget from '../StreakWidget'

// Mock the useApplyFreeze hook
const mockMutateAsync = jest.fn()
const mockApplyFreeze = {
  mutateAsync: mockMutateAsync,
  isPending: false,
}

jest.mock('@/hooks/useStreaks', () => ({
  useApplyFreeze: () => mockApplyFreeze,
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockMutateAsync.mockResolvedValue(undefined)
  mockApplyFreeze.isPending = false
})

describe('StreakWidget — Use Freeze button', () => {
  it('renders "Use Freeze" button when freezesAvailable > 0', () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={2} />)
    expect(screen.getByRole('button', { name: /Use Freeze/i })).toBeInTheDocument()
  })

  it('does NOT render "Use Freeze" button when freezesAvailable === 0', () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={0} />)
    expect(screen.queryByRole('button', { name: /Use Freeze/i })).not.toBeInTheDocument()
  })

  it('opens AlertDialog when "Use Freeze" button is clicked', () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={2} />)
    fireEvent.click(screen.getByRole('button', { name: /Use Freeze/i }))
    expect(screen.getByText('Use a streak freeze?')).toBeInTheDocument()
  })

  it('dialog shows the correct freeze count', () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={3} />)
    fireEvent.click(screen.getByRole('button', { name: /Use Freeze/i }))
    expect(screen.getByText(/3 freezes/i)).toBeInTheDocument()
  })

  it('dialog shows singular "freeze" when count is 1', () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={1} />)
    fireEvent.click(screen.getByRole('button', { name: /Use Freeze/i }))
    // Should show "1 freeze" not "1 freezes"
    expect(screen.getByText(/1 freeze/i)).toBeInTheDocument()
    expect(screen.queryByText(/1 freezes/i)).not.toBeInTheDocument()
  })

  it('clicking "Use Freeze" in dialog calls applyFreeze.mutateAsync()', async () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={2} />)
    fireEvent.click(screen.getByRole('button', { name: /Use Freeze/i }))

    // Click the action button inside the dialog
    const dialogActionButtons = screen.getAllByRole('button', { name: /Use Freeze/i })
    // The dialog action button is the one in the AlertDialogFooter
    const actionButton = dialogActionButtons[dialogActionButtons.length - 1]
    fireEvent.click(actionButton)

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1)
    })
  })

  it('clicking "Cancel" closes dialog without calling mutateAsync', async () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={2} />)
    fireEvent.click(screen.getByRole('button', { name: /Use Freeze/i }))

    // Dialog should be open
    expect(screen.getByText('Use a streak freeze?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }))

    await waitFor(() => {
      expect(screen.queryByText('Use a streak freeze?')).not.toBeInTheDocument()
    })
    expect(mockMutateAsync).not.toHaveBeenCalled()
  })
})
