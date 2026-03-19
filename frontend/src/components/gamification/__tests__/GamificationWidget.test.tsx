import React from 'react'
import { render, screen } from '@testing-library/react'
import { GamificationWidget } from '../GamificationWidget'

jest.mock('@/hooks/useGamification', () => ({
  useProfile: jest.fn(),
}))

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

import { useProfile } from '@/hooks/useGamification'

const mockUseProfile = useProfile as jest.MockedFunction<typeof useProfile>

const mockProfile = {
  levels: {
    fitness: {
      totalXP: 250,
      level: 3,
      class: 'Knight',
      current: 200,
      next: 300,
    },
    productivity: {
      totalXP: 150,
      level: 2,
      class: 'Squire',
      current: 100,
      next: 200,
    },
  },
  dominantClass: 'Knight',
  dominantLevel: 3,
  totalXP: 400,
  achievements: [],
  recentXP: [],
}

describe('GamificationWidget', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows loading state when isLoading is true', () => {
    mockUseProfile.mockReturnValue({
      data: undefined,
      isLoading: true,
    } as unknown as ReturnType<typeof useProfile>)

    const { container } = render(<GamificationWidget />)
    // Loading state renders an animated pulse div, no card content
    const pulseDiv = container.querySelector('.animate-pulse')
    expect(pulseDiv).toBeInTheDocument()
  })

  it('shows XP earned today when profile loads', () => {
    const today = new Date().toISOString()
    mockUseProfile.mockReturnValue({
      data: {
        ...mockProfile,
        recentXP: [
          { id: '1', track: 'FITNESS', amount: 50, reason: 'HABIT_COMPLETE', createdAt: today },
          { id: '2', track: 'FITNESS', amount: 30, reason: 'STREAK_MILESTONE', createdAt: today },
        ],
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useProfile>)

    render(<GamificationWidget />)
    expect(screen.getByText(/\+80 XP today/)).toBeInTheDocument()
  })

  it('shows link to /profile page', () => {
    mockUseProfile.mockReturnValue({
      data: mockProfile,
      isLoading: false,
    } as unknown as ReturnType<typeof useProfile>)

    render(<GamificationWidget />)
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/profile')
  })

  it('renders nothing when data is null', () => {
    mockUseProfile.mockReturnValue({
      data: null,
      isLoading: false,
    } as unknown as ReturnType<typeof useProfile>)

    const { container } = render(<GamificationWidget />)
    expect(container.firstChild).toBeNull()
  })
})
