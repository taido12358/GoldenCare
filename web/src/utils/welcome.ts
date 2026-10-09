import type { User } from '../services/authService'

// Trang chào mừng chỉ hiện một lần cho mỗi tài khoản trên mỗi trình duyệt, ngay sau khi tạo/vào gia đình.
const key = (userId: string) => `gm_welcome_seen_v1:${userId}`

export function hasSeenWelcome(userId: string | undefined): boolean {
  if (!userId) return true
  try { return localStorage.getItem(key(userId)) === '1' } catch { return true }
}

export function markWelcomeSeen(userId: string | undefined) {
  if (!userId) return
  try { localStorage.setItem(key(userId), '1') } catch { /* chế độ riêng tư: bỏ qua */ }
}

export function homePathFor(user: Pick<User, 'role'> | null | undefined): string {
  return user?.role === 'elder' ? '/elder-home' : '/home'
}

/** Nơi đến sau khi thiết lập gia đình xong: trang chào mừng (lần đầu) rồi mới tới trang chủ. */
export function pathAfterFamilySetup(user: (Pick<User, 'role'> & { id?: string }) | null | undefined): string {
  if (user?.role === 'elder') return '/elder-home'
  return hasSeenWelcome(user?.id) ? homePathFor(user) : '/welcome'
}
