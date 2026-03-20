import { act, renderHook } from '@testing-library/react'
import { useCaregiverStore } from '../caregiverStore'

beforeEach(() => {
  useCaregiverStore.getState().setActingAs(null)
})

describe('caregiverStore', () => {
  it('defaults to null (Me)', () => {
    const { result } = renderHook(() => useCaregiverStore())
    expect(result.current.actingAs).toBeNull()
  })

  it('can set actingAs to a userId', () => {
    const { result } = renderHook(() => useCaregiverStore())
    act(() => result.current.setActingAs({ id: 'user-1', name: 'Alice' }))
    expect(result.current.actingAs).toEqual({ id: 'user-1', name: 'Alice' })
  })

  it('can clear actingAs', () => {
    const { result } = renderHook(() => useCaregiverStore())
    act(() => result.current.setActingAs({ id: 'user-1', name: 'Alice' }))
    act(() => result.current.setActingAs(null))
    expect(result.current.actingAs).toBeNull()
  })
})
