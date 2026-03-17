import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { GoalForm } from '../GoalForm'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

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
})
