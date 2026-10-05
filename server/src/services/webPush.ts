import webpush from 'web-push'
import { createHash } from 'crypto'
import { v4 as uuid } from 'uuid'
import { query } from '../config/db'
import { logger } from '../utils/logger'

/**
 * Web Push (thông báo đẩy tới trình duyệt/PWA đã cài của con cháu) — ADR-0010, giai đoạn 2.
 * Tắt mặc định: chỉ bật khi đặt đủ VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mẫu ttsService / features.ts).
 * Thiếu → mọi hàm ở đây thành no-op, chuông thông báo trong ứng dụng vẫn chạy bình thường.
 * Sinh khoá:  npx web-push generate-vapid-keys   (VAPID_SUBJECT dạng mailto:ban@example.com hoặc https://…)
 */
const PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || ''
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || ''
const SUBJECT = process.env.VAPID_SUBJECT || ''

export function isPushEnabled(): boolean { return !!(PUBLIC_KEY && PRIVATE_KEY && SUBJECT) }
export function getPublicKey(): string { return PUBLIC_KEY }

let configured = false
function ensureConfigured(): boolean {
  if (!isPushEnabled()) return false
  if (!configured) { webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY); configured = true }
  return true
}

// Server sẽ POST tới endpoint do CLIENT cung cấp → nếu không giới hạn, người dùng đăng nhập bất kỳ có thể bắt server gọi
// tới địa chỉ nội bộ (SSRF: mysql, api, cloudflared…). Chỉ chấp nhận https tới đúng các dịch vụ push của trình duyệt.
const ALLOWED_PUSH_HOSTS = [
  'fcm.googleapis.com',            // Chrome / Edge / Android
  'push.services.mozilla.com',     // Firefox (updates.push.services.mozilla.com)
  'push.apple.com',                // Safari / iOS (web.push.apple.com)
  'notify.windows.com',            // Edge cũ / Windows (*.notify.windows.com)
]
export function isAllowedPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false
  let u: URL
  try { u = new URL(endpoint) } catch { return false }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false
  const host = u.hostname.toLowerCase()
  return ALLOWED_PUSH_HOSTS.some(h => host === h || host.endsWith('.' + h))
}

export function hashEndpoint(endpoint: string): string {
  return createHash('sha256').update(endpoint).digest('hex')
}

export interface PushSubscriptionInput { endpoint: string; keys: { p256dh: string; auth: string } }

/** Lưu/cập nhật subscription. Cùng 1 trình duyệt đăng nhập tài khoản khác → chuyển sang tài khoản mới (không bắn nhầm người cũ). */
export async function saveSubscription(userId: string, sub: PushSubscriptionInput, userAgent: string | null): Promise<void> {
  await query(
    `INSERT INTO push_subscriptions (id, user_id, endpoint_hash, endpoint, p256dh, auth, user_agent, failed_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)
     ON DUPLICATE KEY UPDATE user_id=VALUES(user_id), p256dh=VALUES(p256dh), auth=VALUES(auth), user_agent=VALUES(user_agent), failed_count=0`,
    [uuid(), userId, hashEndpoint(sub.endpoint), sub.endpoint, sub.keys.p256dh, sub.keys.auth, userAgent ? userAgent.slice(0, 255) : null],
  )
}

/** Chỉ xoá subscription CỦA CHÍNH người gọi. */
export async function removeSubscription(userId: string, endpoint: string): Promise<void> {
  await query('DELETE FROM push_subscriptions WHERE user_id=? AND endpoint_hash=?', [userId, hashEndpoint(endpoint)])
}

export interface PushPayload {
  title: string
  body?: string | null
  url?: string
  /** Nhóm thông báo — cùng tag sẽ thay thế nhau trong khay; mỗi loại cần tag riêng (F-006). */
  tag?: string
  /** true = hiện thông báo mới dù tag đã có trong khay (không im lặng thay thế). */
  renotify?: boolean
  /** true = thông báo ở lại cho đến khi người dùng bấm (dùng cho call_me / alert khẩn). */
  requireInteraction?: boolean
  urgency?: 'very-low' | 'low' | 'normal' | 'high'
}

const MAX_FAILURES = 5

/** Gửi tới mọi thiết bị đã đăng ký của các user. Không bao giờ throw — thông báo đẩy là phụ (xem notify.ts). */
export async function pushToUsers(userIds: string[], payload: PushPayload): Promise<void> {
  try {
    if (userIds.length === 0 || !ensureConfigured()) return
    const subs = await query<{ id: string; endpoint: string; p256dh: string; auth: string; failed_count: number }>(
      `SELECT id, endpoint, p256dh, auth, failed_count FROM push_subscriptions WHERE user_id IN (${userIds.map(() => '?').join(',')})`,
      userIds,
    )
    const body = JSON.stringify({
      title: payload.title,
      body: payload.body ?? '',
      url: payload.url ?? '/notifications',
      tag: payload.tag,
      renotify: payload.renotify,
      requireInteraction: payload.requireInteraction,
    })
    const urgency = payload.urgency ?? 'normal'
    await Promise.all(subs.map(async s => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 3600, urgency })
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          await query('DELETE FROM push_subscriptions WHERE id=?', [s.id]).catch(() => {}) // thiết bị đã huỷ đăng ký
        } else if (s.failed_count + 1 >= MAX_FAILURES) {
          await query('DELETE FROM push_subscriptions WHERE id=?', [s.id]).catch(() => {})
        } else {
          await query('UPDATE push_subscriptions SET failed_count=failed_count+1 WHERE id=?', [s.id]).catch(() => {})
        }
      }
    }))
  } catch (err) {
    logger.warn('[PUSH] gửi thất bại (bỏ qua):', err instanceof Error ? err.message : String(err))
  }
}
