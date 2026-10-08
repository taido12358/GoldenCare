/**
 * Chống dò mật khẩu admin. Lưu trong RAM (server chạy 1 instance) — reset khi khởi động lại, đủ dùng
 * vì kèm audit log bền trong DB (services/adminAudit.ts) và đăng nhập bị chậm bởi scrypt.
 *
 * Hai lớp giới hạn:
 *  - theo IP: tối đa PER_IP_MAX lần SAI trong WINDOW_MS, quá thì khoá IP đó tới hết cửa sổ;
 *  - toàn cục: tối đa GLOBAL_MAX lần SAI (mọi IP) trong WINDOW_MS, quá thì khoá MỌI đăng nhập admin
 *    tới hết cửa sổ — chặn brute-force phân tán từ nhiều IP. Đổi lại kẻ tấn công có thể cố tình gây
 *    khoá tạm; chấp nhận vì admin đăng nhập hiếm và chỉ khoá tối đa WINDOW_MS.
 * Đăng nhập ĐÚNG xoá bộ đếm của IP đó (không xoá bộ đếm toàn cục).
 */
export const WINDOW_MS = 15 * 60_000
export const PER_IP_MAX = 5
export const GLOBAL_MAX = 20

let ipFailures = new Map<string, number[]>()
let globalFailures: number[] = []

function prune(list: number[], now: number): number[] {
  return list.filter(t => t > now - WINDOW_MS)
}

export interface GuardResult { allowed: boolean; retryAfterSec: number }

export function checkLoginAllowed(ip: string, now = Date.now()): GuardResult {
  globalFailures = prune(globalFailures, now)
  const own = prune(ipFailures.get(ip) ?? [], now)
  if (own.length > 0) ipFailures.set(ip, own); else ipFailures.delete(ip)

  const blockers: number[] = []
  if (own.length >= PER_IP_MAX) blockers.push(own[0] + WINDOW_MS)
  if (globalFailures.length >= GLOBAL_MAX) blockers.push(globalFailures[0] + WINDOW_MS)
  if (blockers.length === 0) return { allowed: true, retryAfterSec: 0 }
  return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((Math.max(...blockers) - now) / 1000)) }
}

export function recordLoginFailure(ip: string, now = Date.now()): void {
  ipFailures.set(ip, [...prune(ipFailures.get(ip) ?? [], now), now])
  globalFailures = [...prune(globalFailures, now), now]
}

export function recordLoginSuccess(ip: string): void {
  ipFailures.delete(ip)
}

/** Chỉ dùng trong test. */
export function resetLoginGuard(): void {
  ipFailures = new Map()
  globalFailures = []
}
