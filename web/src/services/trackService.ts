import api from './api'

/** Ghi 1 lượt truy cập web (gọi 1 lần mỗi phiên trình duyệt, không cần đăng nhập) — số liệu cho trang quản trị. */
export function trackWebVisit(path: string): void {
  const KEY = 'gm-visit-tracked'
  if (sessionStorage.getItem(KEY)) return
  sessionStorage.setItem(KEY, '1')
  api.post('/track/visit', { platform: 'web', path }).catch(() => { /* thống kê — lỗi thì bỏ qua */ })
}
