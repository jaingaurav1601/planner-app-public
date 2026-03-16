import { render, screen } from '@testing-library/react'
import StatsCard from '../StatsCard'

describe('StatsCard', () => {
  it('renders title and value', () => {
    render(<StatsCard title="Total Tasks" value={42} />)
    expect(screen.getByText('Total Tasks')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it('renders subtitle when provided', () => {
    render(<StatsCard title="Streak" value={7} subtitle="days" />)
    expect(screen.getByText('days')).toBeInTheDocument()
  })

  it('does not render subtitle when not provided', () => {
    render(<StatsCard title="Tasks" value={10} />)
    expect(screen.queryByText('days')).not.toBeInTheDocument()
  })
})
