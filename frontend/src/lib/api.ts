import axios from 'axios'
import { useAuthStore } from '@/store/authStore'
import { useCaregiverStore } from '@/store/caregiverStore'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Request interceptor: attach Bearer token and X-Acting-As header
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  const actingAs = useCaregiverStore.getState().actingAs
  const isRevokeLink = config.method === 'delete' && /^\/api\/caregivers\/links\//.test(config.url ?? '')
  if (actingAs && !isRevokeLink) {
    config.headers['X-Acting-As'] = actingAs.id
  }
  return config
})

// Response interceptor: on 401, try refresh
let isRefreshing = false
let refreshQueue: Array<(token: string) => void> = []

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          refreshQueue.push((token) => {
            original.headers.Authorization = `Bearer ${token}`
            resolve(api(original))
          })
        })
      }

      original._retry = true
      isRefreshing = true

      try {
        const refreshToken = useAuthStore.getState().refreshToken
        if (!refreshToken) throw new Error('No refresh token')

        const { data } = await axios.post(`${API_URL}/api/auth/refresh`, { refreshToken })
        const newAccessToken = data.data.accessToken
        const newRefreshToken = data.data.refreshToken

        useAuthStore.getState().setTokens(newAccessToken, newRefreshToken)
        refreshQueue.forEach((cb) => cb(newAccessToken))
        refreshQueue = []
        isRefreshing = false

        original.headers.Authorization = `Bearer ${newAccessToken}`
        return api(original)
      } catch (refreshError) {
        refreshQueue = []
        isRefreshing = false
        useAuthStore.getState().logout()
        if (typeof window !== 'undefined') {
          window.location.href = '/login'
        }
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)

export default api
