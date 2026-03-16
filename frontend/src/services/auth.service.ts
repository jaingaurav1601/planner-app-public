import api from '@/lib/api'

export interface AuthResponse {
  user: { id: string; name: string; email: string; timezone: string }
  accessToken: string
  refreshToken: string
}

export async function register(name: string, email: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post('/api/auth/register', { name, email, password })
  return data.data
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post('/api/auth/login', { email, password })
  return data.data
}

export async function refreshTokens(refreshToken: string) {
  const { data } = await api.post('/api/auth/refresh', { refreshToken })
  return data.data as { accessToken: string; refreshToken: string }
}

export async function logout(refreshToken: string) {
  await api.post('/api/auth/logout', { refreshToken })
}

export async function getMe() {
  const { data } = await api.get('/api/auth/me')
  return data.data.user
}
