import React from 'react'
import { render, screen } from '@testing-library/react'
import { HabitHeatmap } from '../HabitHeatmap'

const today = new Date().toISOString().split('T')[0]
const yesterday = (() => { const d = new Date(); d.setDate(d.getDate()-1); return d.toISOString().split('T')[0] })()

describe('HabitHeatmap', () => {
  it('renders green cell for completed day', () => {
    const { container } = render(<HabitHeatmap logs={[{ date: today, missed: false }]} currentStreak={1} />)
    const greenCell = container.querySelector('[title="' + today + '"]')
    expect(greenCell).toHaveClass('bg-green-500/80')
  })

  it('renders red cell for missed day', () => {
    const { container } = render(<HabitHeatmap logs={[{ date: yesterday, missed: true }]} currentStreak={0} />)
    const redCell = container.querySelector('[title="' + yesterday + '"]')
    expect(redCell).toHaveClass('bg-red-900/60')
  })

  it('renders grey cell for day with no log entry', () => {
    const { container } = render(<HabitHeatmap logs={[]} currentStreak={0} />)
    const cells = container.querySelectorAll('[title]')
    // All 30 cells should be grey (no log)
    cells.forEach((cell) => expect(cell).toHaveClass('bg-[#1e2433]'))
  })

  it('shows current streak count', () => {
    render(<HabitHeatmap logs={[]} currentStreak={7} />)
    expect(screen.getByText(/7 day streak/)).toBeInTheDocument()
  })

  it('cells have accessible aria-label with date and status', () => {
    const { container } = render(<HabitHeatmap logs={[{ date: today, missed: false }]} currentStreak={1} />)
    const cell = container.querySelector(`[title="${today}"]`)
    expect(cell).toHaveAttribute('aria-label', `${today}: completed`)
  })
})
