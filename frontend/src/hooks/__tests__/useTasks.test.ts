import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { useUpdateTask } from '../useTasks'
import { tasksService } from '@/services/tasks.service'

jest.mock('@/services/tasks.service', () => ({
  tasksService: { updateTask: jest.fn() },
}))

const mockUpdateTask = tasksService.updateTask as jest.MockedFunction<typeof tasksService.updateTask>

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children)
  return { wrapper: Wrapper, queryClient }
}

describe('useUpdateTask', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('calls tasksService.updateTask with the given id and data', async () => {
    mockUpdateTask.mockResolvedValue({ task: { id: 'task-1', title: 'Test', status: 'IN_PROGRESS', priority: 'LOW', createdAt: '', updatedAt: '' } })

    const { wrapper } = makeWrapper()
    const { result } = renderHook(() => useUpdateTask(), { wrapper })

    await act(async () => {
      result.current.mutate({ id: 'task-1', data: { status: 'IN_PROGRESS' } })
      await new Promise((r) => setTimeout(r, 0))
    })

    expect(mockUpdateTask).toHaveBeenCalledWith('task-1', { status: 'IN_PROGRESS' })
  })

  it('is in error state when updateTask fails', async () => {
    mockUpdateTask.mockRejectedValue(new Error('Network error'))

    const { wrapper } = makeWrapper()
    const { result } = renderHook(() => useUpdateTask(), { wrapper })

    await act(async () => {
      result.current.mutate({ id: 'task-1', data: { status: 'IN_PROGRESS' } })
      await new Promise((r) => setTimeout(r, 0))
    })

    expect(result.current.isError).toBe(true)
  })
})
