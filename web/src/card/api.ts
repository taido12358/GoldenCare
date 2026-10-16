import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type { TemplateId } from './templates'

// Trang thiệp là một ứng dụng riêng (card.html) nên KHÔNG dùng chung axios/Zustand của web chính
// (interceptor 401 ở đó điều hướng sang /login của app). Khoá localStorage giữ nguyên 'gm_card_token'
// như bản cũ (chuc.html) để người đã đăng nhập không phải đăng nhập lại.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/v1'
const TOKEN_KEY = 'gm_card_token'
const REFRESH_KEY = 'gm_card_refresh'

function read(key: string): string {
  try { return localStorage.getItem(key) || '' } catch { return '' }
}
function write(key: string, value: string) {
  try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key) } catch { /* chế độ riêng tư: bỏ qua */ }
}

export const session = {
  access: () => read(TOKEN_KEY),
  has: () => !!read(TOKEN_KEY),
  save(access: string, refresh?: string) { write(TOKEN_KEY, access); if (refresh) write(REFRESH_KEY, refresh) },
  clear() { write(TOKEN_KEY, ''); write(REFRESH_KEY, '') },
}

export const http = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json', 'X-Platform': 'web' },
})

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = session.access()
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshing: Promise<string> | null = null
async function refreshAccess(): Promise<string> {
  const refresh = read(REFRESH_KEY)
  if (!refresh) throw new Error('NO_REFRESH')
  const { data } = await axios.post(`${BASE_URL}/auth/token/refresh`, { refresh_token: refresh })
  if (!data?.success) throw new Error('REFRESH_FAILED')
  session.save(data.data.access_token, data.data.refresh_token ?? refresh)
  return data.data.access_token as string
}

http.interceptors.response.use(
  res => res,
  async (error: AxiosError) => {
    const req = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    if (error.response?.status === 401 && req && !req._retry && read(REFRESH_KEY)) {
      req._retry = true
      try {
        if (!refreshing) refreshing = refreshAccess().finally(() => { refreshing = null })
        const token = await refreshing
        if (req.headers) req.headers.Authorization = `Bearer ${token}`
        return http(req)
      } catch (e) {
        const status = (e as AxiosError).response?.status
        if (status && status >= 400 && status < 500) session.clear()
      }
    }
    return Promise.reject(error)
  },
)

export interface CardData {
  id: string
  sender_name: string
  recipient_name: string
  message: string
  template: TemplateId
  occasion: string
  view_count?: number
  created_at?: string
}

export interface MyCard {
  id: string
  recipient_name: string
  template: TemplateId
  occasion: string
  view_count: number
  created_at: string
}

interface Tokens { access_token: string; refresh_token?: string }
interface Envelope<T> { success: boolean; data: T }

export const cardApi = {
  getCard: (id: string) => http.get<Envelope<{ card: CardData }>>(`/greeting-cards/${encodeURIComponent(id)}`).then(r => r.data.data.card),
  createCard: (body: { recipient_name: string; message: string; template: TemplateId; occasion?: string; sender_name?: string }) =>
    http.post<Envelope<{ id: string; template: TemplateId }>>('/greeting-cards', { occasion: '20-10', ...body }).then(r => r.data.data),
  myCards: () => http.get<Envelope<{ cards: MyCard[] }>>('/greeting-cards/mine').then(r => r.data.data.cards),

  authConfig: () => http.get<Envelope<{ google_client_id?: string; email_login_enabled?: boolean }>>('/auth/config').then(r => r.data.data),
  requestEmailOtp: (email: string) => http.post('/auth/email/request', { email }),
  verifyEmailOtp: (email: string, otp_code: string) =>
    http.post<Envelope<Tokens>>('/auth/email/verify', { email, otp_code }).then(r => r.data.data),
  googleLogin: (credential: string) =>
    http.post<Envelope<Tokens>>('/auth/google', { credential }).then(r => r.data.data),
  me: () => http.get<Envelope<{ user: { id: string; name?: string; email?: string | null } }>>('/auth/me').then(r => r.data.data.user),
}

/** Link công khai của một thiệp (dùng cho QR / chia sẻ). */
export function cardLink(id: string): string {
  return `${window.location.origin}/v/${id}`
}
