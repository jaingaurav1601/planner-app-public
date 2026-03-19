import React from 'react'
import { render, screen } from '@testing-library/react'
import { AchievementGrid } from '../AchievementGrid'
import type { AchievementRecord } from '@/types/gamification.types'

const makeAchievement = (overrides: Partial<AchievementRecord>): AchievementRecord => ({
  id: 'ach-1',
  key: 'test-key',
  name: 'Test Achievement',
  description: 'A test achievement',
  icon: '🏆',
  track: 'FITNESS',
  earned: false,
  earnedAt: null,
  ...overrides,
})

describe('AchievementGrid', () => {
  it('renders "0 / 0" count when empty array passed', () => {
    render(<AchievementGrid achievements={[]} />)
    expect(screen.getByText(/0\/0|0 \/ 0/)).toBeInTheDocument()
  })

  it('shows earned count correctly (2 earned out of 5 total shows "2 / 5")', () => {
    const achievements: AchievementRecord[] = [
      makeAchievement({ id: '1', key: 'a1', earned: true, earnedAt: '2024-01-01' }),
      makeAchievement({ id: '2', key: 'a2', earned: true, earnedAt: '2024-01-02' }),
      makeAchievement({ id: '3', key: 'a3', earned: false }),
      makeAchievement({ id: '4', key: 'a4', earned: false }),
      makeAchievement({ id: '5', key: 'a5', earned: false }),
    ]
    render(<AchievementGrid achievements={achievements} />)
    expect(screen.getByText(/2\/5|2 \/ 5/)).toBeInTheDocument()
  })

  it('shows earned achievements without "???" text', () => {
    const achievements: AchievementRecord[] = [
      makeAchievement({ id: '1', key: 'a1', name: 'First Steps', earned: true, earnedAt: '2024-01-01' }),
    ]
    render(<AchievementGrid achievements={achievements} />)
    expect(screen.getByText('First Steps')).toBeInTheDocument()
    // The earned achievement should not show "???"
    const cells = screen.queryAllByText('???')
    expect(cells).toHaveLength(0)
  })

  it('shows unearned achievements with "???" text', () => {
    const achievements: AchievementRecord[] = [
      makeAchievement({ id: '1', key: 'a1', name: 'Secret Badge', earned: false }),
      makeAchievement({ id: '2', key: 'a2', name: 'Another Secret', earned: false }),
    ]
    render(<AchievementGrid achievements={achievements} />)
    const unknownLabels = screen.getAllByText('???')
    expect(unknownLabels).toHaveLength(2)
  })

  it('shows earned achievement name and icon, hides unearned name', () => {
    const achievements: AchievementRecord[] = [
      makeAchievement({ id: '1', key: 'a1', name: 'Earned One', icon: '🏋️', earned: true, earnedAt: '2024-01-01' }),
      makeAchievement({ id: '2', key: 'a2', name: 'Hidden One', earned: false }),
    ]
    render(<AchievementGrid achievements={achievements} />)
    expect(screen.getByText('Earned One')).toBeInTheDocument()
    expect(screen.queryByText('Hidden One')).not.toBeInTheDocument()
    expect(screen.getByText('???')).toBeInTheDocument()
  })
})
