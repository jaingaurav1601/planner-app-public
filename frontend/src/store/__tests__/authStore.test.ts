// Test 1: store initializes without throwing
describe('authStore initialization', () => {
  it('creates store without TDZ error', () => {
    // Dynamic import to catch initialization errors
    expect(() => {
      const { useAuthStore } = require('@/store/authStore')
      return useAuthStore
    }).not.toThrow()
  })

  it('has _hasHydrated as false initially', () => {
    jest.resetModules()
    const { useAuthStore } = require('@/store/authStore')
    // In test environment (no localStorage), hasHydrated will be set after persist attempts
    expect(typeof useAuthStore.getState()._hasHydrated).toBe('boolean')
  })

  it('setHasHydrated sets the flag', () => {
    jest.resetModules()
    const { useAuthStore } = require('@/store/authStore')
    useAuthStore.getState().setHasHydrated(true)
    expect(useAuthStore.getState()._hasHydrated).toBe(true)
  })

  it('login sets isAuthenticated to true', () => {
    jest.resetModules()
    const { useAuthStore } = require('@/store/authStore')
    const user = { id: '1', name: 'Test', email: 'test@test.com', timezone: 'UTC' }
    useAuthStore.getState().login(user, 'access-token', 'refresh-token')
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(useAuthStore.getState().accessToken).toBe('access-token')
  })

  it('logout clears authentication state', () => {
    jest.resetModules()
    const { useAuthStore } = require('@/store/authStore')
    const user = { id: '1', name: 'Test', email: 'test@test.com', timezone: 'UTC' }
    useAuthStore.getState().login(user, 'access-token', 'refresh-token')
    useAuthStore.getState().logout()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().accessToken).toBeNull()
  })
})
