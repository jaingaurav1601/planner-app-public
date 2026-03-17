import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { GoalForm } from '../GoalForm'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as useGoalsModule from '@/hooks/useGoals'

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
)

describe('GoalForm recurring toggle', () => {
  it('hides targetDate when isRecurring is toggled on', () => {
    render(<GoalForm open={true} onClose={() => {}} />, { wrapper })
    expect(screen.getByLabelText(/target date/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch'))
    expect(screen.queryByLabelText(/target date/i)).not.toBeInTheDocument()
  })

  it('shows emoji picker when isRecurring is toggled on', () => {
    render(<GoalForm open={true} onClose={() => {}} />, { wrapper })
    expect(screen.queryByText('🏋️')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch'))
    expect(screen.getByText('🏋️')).toBeInTheDocument()
  })

  it('submits targetDate as null when isRecurring is true', async () => {
    const mutateAsync = jest.fn().mockResolvedValue({})
    jest.spyOn(useGoalsModule, 'useCreateGoal').mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useGoalsModule.useCreateGoal>)

    render(<GoalForm open={true} onClose={() => {}} />, { wrapper })

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: 'Test recurring goal' },
    })

    fireEvent.click(screen.getByRole('switch'))

    fireEvent.click(screen.getByRole('button', { name: /create goal/i }))

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ targetDate: null })
      )
    })
  })
})
