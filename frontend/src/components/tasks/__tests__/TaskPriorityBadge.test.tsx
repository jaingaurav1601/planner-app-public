import { render, screen } from '@testing-library/react'
import TaskPriorityBadge from '../TaskPriorityBadge'

describe('TaskPriorityBadge', () => {
  it('renders HIGH priority with correct label', () => {
    render(<TaskPriorityBadge priority="HIGH" />)
    expect(screen.getByText('HIGH')).toBeInTheDocument()
  })

  it('renders LOW priority', () => {
    render(<TaskPriorityBadge priority="LOW" />)
    expect(screen.getByText('LOW')).toBeInTheDocument()
  })

  it('renders MEDIUM priority', () => {
    render(<TaskPriorityBadge priority="MEDIUM" />)
    expect(screen.getByText('MEDIUM')).toBeInTheDocument()
  })

  it('renders URGENT priority', () => {
    render(<TaskPriorityBadge priority="URGENT" />)
    expect(screen.getByText('URGENT')).toBeInTheDocument()
  })

  it('applies correct color class for HIGH priority', () => {
    render(<TaskPriorityBadge priority="HIGH" />)
    const badge = screen.getByText('HIGH')
    expect(badge.className).toMatch(/orange/)
  })

  it('applies correct color class for URGENT priority', () => {
    render(<TaskPriorityBadge priority="URGENT" />)
    const badge = screen.getByText('URGENT')
    expect(badge.className).toMatch(/red/)
  })
})
