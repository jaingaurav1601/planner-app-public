import React from 'react'
import { render, screen } from '@testing-library/react'
import { XPTrackCard } from '../XPTrackCard'
import type { TrackLevel } from '@/types/gamification.types'

const fitnessData: TrackLevel = {
  totalXP: 250,
  level: 2,
  class: 'Squire',
  current: 200,
  next: 300,
}

describe('XPTrackCard', () => {
  it('renders the track label for FITNESS track', () => {
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    expect(screen.getByText(/Fitness XP/i)).toBeInTheDocument()
  })

  it('renders the track label for PRODUCTIVITY track', () => {
    const data: TrackLevel = { ...fitnessData, class: 'Squire' }
    render(<XPTrackCard track="PRODUCTIVITY" data={data} />)
    expect(screen.getByText(/Productivity XP/i)).toBeInTheDocument()
  })

  it('renders the level number', () => {
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    expect(screen.getByText(/Lvl 2/)).toBeInTheDocument()
  })

  it('renders the XP amount formatted', () => {
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    // 250 XP shown as part of "250 / 300 XP · ..."
    expect(screen.getByText(/250/)).toBeInTheDocument()
  })

  it('progress bar has correct data-testid="xp-progress-bar"', () => {
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    expect(screen.getByTestId('xp-progress-bar')).toBeInTheDocument()
  })

  it('shows the class title alongside the level', () => {
    render(<XPTrackCard track="FITNESS" data={{ ...fitnessData, class: 'Knight', level: 3 }} />)
    expect(screen.getByText(/Knight/)).toBeInTheDocument()
    expect(screen.getByText(/Lvl 3/)).toBeInTheDocument()
  })

  it('progress bar width reflects XP progress', () => {
    // totalXP=250, current=200, next=300 => (250-200)/(300-200) = 50%
    render(<XPTrackCard track="FITNESS" data={fitnessData} />)
    const bar = screen.getByTestId('xp-progress-bar')
    expect(bar).toHaveStyle({ width: '50%' })
  })

  it('shows "Max" indicator when at max level (level index beyond array)', () => {
    // level=8 is beyond the class name array (indices 0-7), so it renders 'Max'
    const maxData: TrackLevel = {
      totalXP: 9999,
      level: 8,
      class: 'Transcendent',
      current: 9000,
      next: 10000,
    }
    render(<XPTrackCard track="FITNESS" data={maxData} />)
    expect(screen.getByText(/Max/i)).toBeInTheDocument()
  })
})
