import MockAdapter from 'axios-mock-adapter'
import api from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { useCaregiverStore } from '@/store/caregiverStore'

jest.mock('@/store/authStore', () => ({
  useAuthStore: { getState: jest.fn() },
}))
jest.mock('@/store/caregiverStore', () => ({
  useCaregiverStore: { getState: jest.fn() },
}))

const mockUseAuthStore = useAuthStore as jest.Mocked<typeof useAuthStore>
const mockUseCaregiverStore = useCaregiverStore as jest.Mocked<typeof useCaregiverStore>

describe('api interceptor — X-Acting-As header', () => {
  let mock: MockAdapter
  let capturedHeaders: Record<string, string> = {}

  beforeEach(() => {
    mock = new MockAdapter(api)
    capturedHeaders = {}
    // Default auth store: no token
    mockUseAuthStore.getState.mockReturnValue({ accessToken: null } as any)
  })

  afterEach(() => {
    mock.restore()
    jest.clearAllMocks()
  })

  it('includes X-Acting-As header when actingAs is set', async () => {
    mockUseCaregiverStore.getState.mockReturnValue({
      actingAs: { id: 'dep-1', name: 'Mom' },
    } as any)

    mock.onGet('/api/tasks').reply((config) => {
      capturedHeaders = config.headers as Record<string, string>
      return [200, {}]
    })

    await api.get('/api/tasks')

    expect(capturedHeaders['X-Acting-As']).toBe('dep-1')
  })

  it('omits X-Acting-As header when actingAs is null', async () => {
    mockUseCaregiverStore.getState.mockReturnValue({
      actingAs: null,
    } as any)

    mock.onGet('/api/tasks').reply((config) => {
      capturedHeaders = config.headers as Record<string, string>
      return [200, {}]
    })

    await api.get('/api/tasks')

    expect(capturedHeaders['X-Acting-As']).toBeUndefined()
  })

  it('omits X-Acting-As for DELETE /api/caregivers/links/:id even when actingAs is set', async () => {
    mockUseCaregiverStore.getState.mockReturnValue({
      actingAs: { id: 'dep-1', name: 'Mom' },
    } as any)

    mock.onDelete('/api/caregivers/links/link-123').reply((config) => {
      capturedHeaders = config.headers as Record<string, string>
      return [200, {}]
    })

    await api.delete('/api/caregivers/links/link-123')

    expect(capturedHeaders['X-Acting-As']).toBeUndefined()
  })
})
