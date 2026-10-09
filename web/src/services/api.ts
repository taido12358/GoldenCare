import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosError } from 'axios'
import { useAuthStore } from '../store/useAuthStore'
import { clearPageCache } from '../utils/pageCache'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/v1'

export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  // X-Platform giúp server phân biệt lượt dùng web/app trong thống kê admin
  headers: { 'Content-Type': 'application/json', 'X-Platform': 'web' },
})

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshPromise: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  const refreshToken = useAuthStore.getState().refreshToken
  if (!refreshToken) throw new Error('NO_REFRESH_TOKEN')
  const { data } = await axios.post(`${BASE_URL}/auth/token/refresh`, { refresh_token: refreshToken })
  if (!data?.success) throw new Error('REFRESH_FAILED')
  const newAccess: string = data.data.access_token
  const newRefresh: string = data.data.refresh_token ?? refreshToken
  useAuthStore.getState().setTokens(newAccess, newRefresh)
  return newAccess
}

api.interceptors.response.use(
  res => {
    // Mọi thao tác ghi thành công (thêm/sửa/xoá…) làm bộ nhớ đệm trang hết hiệu lực — xem utils/pageCache.ts.
    // Nhờ vậy dữ liệu "cũ" chỉ có thể là do người KHÁC sửa, và cũng được tải lại ngay ở nền.
    const method = res.config?.method
    if (method && method !== 'get') clearPageCache()
    return res
  },
  async (error: AxiosError) => {
    const req = error.config as InternalAxiosRequestConfig & { _retry?: boolean }
    if (error.response?.status === 401 && req && !req._retry) {
      req._retry = true
      try {
        if (!refreshPromise) refreshPromise = refreshAccessToken().finally(() => { refreshPromise = null })
        const token = await refreshPromise
        if (req.headers) req.headers.Authorization = `Bearer ${token}`
        return api(req)
      } catch (refreshErr) {
        // Chỉ đăng xuất khi server TỪ CHỐI refresh token (4xx) — lỗi mạng/5xx thì giữ phiên,
        // người dùng chỉ mất đăng nhập khi tự bấm "Đăng xuất".
        const status = (refreshErr as AxiosError).response?.status
        if (status && status >= 400 && status < 500) useAuthStore.getState().logout()
      }
    }
    return Promise.reject(error)
  },
)

export default api
