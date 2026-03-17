import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { TodayHabitsList } from '../TodayHabitsList'

jest.mock('@/hooks/useHabits', () => ({
  useTodayHabits: jest.fn(),
  useCompleteHabit: jest.fn(),
}))

// Mock motion/react to avoid animation complexity in tests
jest.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  },
  useInView: () => true,
}))

// Mock AnimatedList — it uses motion and complex scroll logic
jest.mock('@/components/reactbits/AnimatedList', () => ({
  __esModule: true,
  default: ({ items, children }: { items: unknown[]; children?: React.ReactNode }) => (
    <div data-testid="animated-list">{children ?? items?.map((item, i) => <div key={i}>{item as React.ReactNode}</div>)}</div>
  ),
}))

import { useTodayHabits, useCompleteHabit } from '@/hooks/useHabits'

const mockUseTodayHabits = useTodayHabits as jest.MockedFunction<typeof useTodayHabits>
const mockUseCompleteHabit = useCompleteHabit as jest.MockedFunction<typeof useCompleteHabit>

const mockMutate = jest.fn()

const defaultMutationResult = {
  mutate: mockMutate,
  isPending: false,
  isIdle: true,
  isSuccess: false,
  isError: false,
  data: undefined,
  error: null,
  reset: jest.fn(),
  mutateAsync: jest.fn(),
  context: undefined,
  failureCount: 0,
  failureReason: null,
  isPaused: false,
  status: 'idle' as const,
  submittedAt: 0,
  variables: undefined,
}

describe('TodayHabitsList', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseCompleteHabit.mockReturnValue(defaultMutationResult as unknown as ReturnType<typeof useCompleteHabit>)
  })

  it('shows loading indicator when isLoading is true', () => {
    mockUseTodayHabits.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      isPending: true,
      isSuccess: false,
      status: 'pending',
      fetchStatus: 'fetching',
      isFetching: true,
      isRefetching: false,
      isStale: false,
      isPlaceholderData: false,
      dataUpdatedAt: 0,
      errorUpdatedAt: 0,
      errorUpdateCount: 0,
      failureCount: 0,
      failureReason: null,
      isFetchedAfterMount: false,
      isFetched: false,
      isInitialLoading: true,
      isLoadingError: false,
      isPaused: false,
      isRefetchError: false,
      refetch: jest.fn(),
      promise: Promise.resolve(undefined),
    } as unknown as ReturnType<typeof useTodayHabits>)

    render(<TodayHabitsList />)
    expect(screen.getByTestId('habits-loading')).toBeInTheDocument()
  })

  it('shows "No habits today" when data is empty', () => {
    mockUseTodayHabits.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      isPending: false,
      isSuccess: true,
      status: 'success',
      fetchStatus: 'idle',
      isFetching: false,
      isRefetching: false,
      isStale: false,
      isPlaceholderData: false,
      dataUpdatedAt: Date.now(),
      errorUpdatedAt: 0,
      errorUpdateCount: 0,
      failureCount: 0,
      failureReason: null,
      isFetchedAfterMount: true,
      isFetched: true,
      isInitialLoading: false,
      isLoadingError: false,
      isPaused: false,
      isRefetchError: false,
      refetch: jest.fn(),
      promise: Promise.resolve([]),
    } as unknown as ReturnType<typeof useTodayHabits>)

    render(<TodayHabitsList />)
    expect(screen.getByText(/no habits today/i)).toBeInTheDocument()
  })

  it('renders habits with title and icon', () => {
    mockUseTodayHabits.mockReturnValue({
      data: [
        {
          taskId: '1',
          title: 'Morning Run',
          habitIcon: '🏃',
          habitStreak: 3,
          isCompleted: false,
          status: 'TODO',
          goalId: 'goal-1',
        },
      ],
      isLoading: false,
      isError: false,
      error: null,
      isPending: false,
      isSuccess: true,
      status: 'success',
      fetchStatus: 'idle',
      isFetching: false,
      isRefetching: false,
      isStale: false,
      isPlaceholderData: false,
      dataUpdatedAt: Date.now(),
      errorUpdatedAt: 0,
      errorUpdateCount: 0,
      failureCount: 0,
      failureReason: null,
      isFetchedAfterMount: true,
      isFetched: true,
      isInitialLoading: false,
      isLoadingError: false,
      isPaused: false,
      isRefetchError: false,
      refetch: jest.fn(),
      promise: Promise.resolve([]),
    } as unknown as ReturnType<typeof useTodayHabits>)

    render(<TodayHabitsList />)
    expect(screen.getByText('Morning Run')).toBeInTheDocument()
    expect(screen.getByText('🏃')).toBeInTheDocument()
  })

  it('calls mutate with taskId when checkbox is clicked', () => {
    mockUseTodayHabits.mockReturnValue({
      data: [
        {
          taskId: '1',
          title: 'Morning Run',
          habitIcon: '🏃',
          habitStreak: 3,
          isCompleted: false,
          status: 'TODO',
          goalId: 'goal-1',
        },
      ],
      isLoading: false,
      isError: false,
      error: null,
      isPending: false,
      isSuccess: true,
      status: 'success',
      fetchStatus: 'idle',
      isFetching: false,
      isRefetching: false,
      isStale: false,
      isPlaceholderData: false,
      dataUpdatedAt: Date.now(),
      errorUpdatedAt: 0,
      errorUpdateCount: 0,
      failureCount: 0,
      failureReason: null,
      isFetchedAfterMount: true,
      isFetched: true,
      isInitialLoading: false,
      isLoadingError: false,
      isPaused: false,
      isRefetchError: false,
      refetch: jest.fn(),
      promise: Promise.resolve([]),
    } as unknown as ReturnType<typeof useTodayHabits>)

    render(<TodayHabitsList />)
    const checkbox = screen.getByRole('checkbox', { name: /morning run/i })
    fireEvent.click(checkbox)
    expect(mockMutate).toHaveBeenCalledWith('1')
  })

  it('shows completed habits as checked (optimistic UI)', () => {
    mockUseTodayHabits.mockReturnValue({
      data: [
        {
          taskId: '1',
          title: 'Morning Run',
          habitIcon: '🏃',
          habitStreak: 3,
          isCompleted: true,
          status: 'DONE',
          goalId: 'goal-1',
        },
      ],
      isLoading: false,
      isError: false,
      error: null,
      isPending: false,
      isSuccess: true,
      status: 'success',
      fetchStatus: 'idle',
      isFetching: false,
      isRefetching: false,
      isStale: false,
      isPlaceholderData: false,
      dataUpdatedAt: Date.now(),
      errorUpdatedAt: 0,
      errorUpdateCount: 0,
      failureCount: 0,
      failureReason: null,
      isFetchedAfterMount: true,
      isFetched: true,
      isInitialLoading: false,
      isLoadingError: false,
      isPaused: false,
      isRefetchError: false,
      refetch: jest.fn(),
      promise: Promise.resolve([]),
    } as unknown as ReturnType<typeof useTodayHabits>)

    render(<TodayHabitsList />)
    const checkbox = screen.getByRole('checkbox', { name: /morning run/i })
    expect(checkbox).toBeChecked()
    expect(checkbox).toBeDisabled()
  })
})
