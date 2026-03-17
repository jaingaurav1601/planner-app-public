import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { toast } from 'sonner'
import { useCompleteHabit } from '../useHabits'
import { tasksService } from '@/services/tasks.service'
import type { TodayHabit } from '@/types/goal.types'

jest.mock('@/services/tasks.service', () => ({
  tasksService: { completeTask: jest.fn() },
}))
jest.mock('@/services/habits.service', () => ({
  habitsService: { getTodayHabits: jest.fn() },
}))
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }))

const mockCompleteTask = tasksService.completeTask as jest.MockedFunction<typeof tasksService.completeTask>
const mockToastError = toast.error as jest.MockedFunction<typeof toast.error>

const habit: TodayHabit = {
  taskId: 'task-1',
  title: 'Morning Run',
  status: 'TODO',
  habitIcon: '🏃',
  goalId: 'goal-1',
  habitStreak: 2,
  isCompleted: false,
}

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  queryClient.setQueryData(['habits', 'today'], [habit])
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children)
  return { wrapper: Wrapper, queryClient }
}

describe('useCompleteHabit', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('optimistically marks habit as complete before mutation resolves', async () => {
    let resolveMutation!: () => void
    mockCompleteTask.mockReturnValue(
      new Promise<never>((resolve) => { resolveMutation = resolve as () => void })
    )

    const { wrapper, queryClient } = makeWrapper()
    const { result } = renderHook(() => useCompleteHabit(), { wrapper })

    await act(async () => {
      result.current.mutate('task-1')
      // Flush microtasks so onMutate (async) runs before checking cache
      await Promise.resolve()
      await Promise.resolve()
    })

    // onMutate has run; the long-pending mutation hasn't resolved yet
    const updated = queryClient.getQueryData<TodayHabit[]>(['habits', 'today'])
    expect(updated?.[0].isCompleted).toBe(true)
    expect(updated?.[0].status).toBe('DONE')

    resolveMutation()
  })

  it('reverts optimistic update and shows toast on error', async () => {
    mockCompleteTask.mockRejectedValue(new Error('Network error'))

    const { wrapper, queryClient } = makeWrapper()
    const { result } = renderHook(() => useCompleteHabit(), { wrapper })

    await act(async () => {
      result.current.mutate('task-1')
      // Wait for the mutation to settle
      await new Promise((r) => setTimeout(r, 0))
    })

    // Cache should be reverted to original state
    const reverted = queryClient.getQueryData<TodayHabit[]>(['habits', 'today'])
    expect(reverted?.[0].isCompleted).toBe(false)

    // Error toast should have been shown
    expect(mockToastError).toHaveBeenCalledWith('Failed to complete habit — please try again')
  })
})
