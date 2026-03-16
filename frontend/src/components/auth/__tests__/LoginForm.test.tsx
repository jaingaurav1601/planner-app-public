import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import LoginForm from '../LoginForm'

// Mock the auth service to prevent actual API calls
jest.mock('@/services/auth.service', () => ({
  login: jest.fn(),
}))

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

// Mock Zustand store
jest.mock('@/store/authStore', () => ({
  useAuthStore: jest.fn((selector: any) => selector({
    login: jest.fn(),
    isAuthenticated: false,
    logout: jest.fn(),
    setTokens: jest.fn(),
    user: null,
    accessToken: null,
    refreshToken: null,
    _hasHydrated: true,
    setHasHydrated: jest.fn(),
  })),
}))

describe('LoginForm', () => {
  it('shows validation error for invalid email', async () => {
    render(<LoginForm />)
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'notanemail' } })
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => {
      expect(screen.getByText(/invalid email/i)).toBeInTheDocument()
    })
  })

  it('shows error if password too short', async () => {
    render(<LoginForm />)
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'valid@test.com' } })
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: '1234' } })
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => {
      expect(screen.getByText(/at least 8/i)).toBeInTheDocument()
    })
  })

  it('renders email and password fields', () => {
    render(<LoginForm />)
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
  })
})
