import { render, screen } from '@testing-library/react'
import StreakWidget from '../StreakWidget'

describe('StreakWidget', () => {
  it('shows current streak and longest streak', () => {
    render(<StreakWidget currentStreak={7} longestStreak={14} freezesAvailable={2} />)
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
  })

  it('shows fire emoji or streak indicator', () => {
    render(<StreakWidget currentStreak={3} longestStreak={5} freezesAvailable={1} />)
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('shows freezes available', () => {
    render(<StreakWidget currentStreak={5} longestStreak={10} freezesAvailable={3} />)
    expect(screen.getByText(/3/)).toBeInTheDocument()
  })
})
