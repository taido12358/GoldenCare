import axios from 'axios'
import { useAdminAuth } from './adminAuthStore'

/**
 * Axios riêng cho web admin — KHÔNG dùng chung services/api.ts của người dùng: không gửi
 * X-Platform, không tự refresh token (token admin sống ngắn), 401 = phiên hết hạn → đăng xuất và
 * về trang đăng nhập.
 */
export const adminApi = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/v1',
  timeout: 15000,
})

adminApi.interceptors.request.use(config => {
  const token = useAdminAuth.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

adminApi.interceptors.response.use(
  res => res,
  err => {
    const isLogin = String(err.config?.url ?? '').includes('/admin/auth/login')
    if (err.response?.status === 401 && !isLogin) {
      useAdminAuth.getState().logout()
      if (window.location.pathname !== '/login') window.location.replace('/login')
    }
    return Promise.reject(err)
  },
)
