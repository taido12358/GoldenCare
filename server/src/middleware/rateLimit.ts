import { Request, Response, NextFunction } from 'express'

/**
 * Rate-limit đơn giản, lưu trong RAM (đủ dùng — server chạy 1 instance duy nhất trên mini PC,
 * không cần Redis/store phân tán, xem `docs/architecture/overview.md`). Trước đây KHÔNG có bất kỳ
 * giới hạn tốc độ nào trên toàn bộ endpoint xác thực (OTP/email/Google/refresh) — cho phép SMS-bomb
 * số điện thoại bất kỳ, và brute-force mã OTP 6 số (1 triệu khả năng) không giới hạn số lần thử.
 *
 * Khoá theo IP + (nếu có) số điện thoại/email trong body — giới hạn kép: vừa chặn 1 IP spam nhiều
 * số khác nhau, vừa chặn nhiều IP cùng nhắm vào 1 số/email (vd botnet phân tán brute-force 1 nạn
 * nhân cụ thể).
 */
interface Bucket { count: number; resetAt: number }
const buckets = new Map<string, Bucket>()

// Dọn bucket hết hạn định kỳ để Map không phình to vô hạn theo thời gian chạy server.
setInterval(() => {
  const now = Date.now()
  for (const [key, b] of buckets) {
    if (b.resetAt < now) buckets.delete(key)
  }
}, 10 * 60 * 1000).unref()

function hit(key: string, windowMs: number, max: number): boolean {
  const now = Date.now()
  const existing = buckets.get(key)
  if (!existing || existing.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }
  existing.count += 1
  return existing.count <= max
}

interface RateLimitOptions {
  windowMs: number
  max: number
  /** Trường trong req.body dùng làm 1 phần khoá (vd 'phone', 'email') — kèm IP để giới hạn kép. */
  bodyKeyField?: string
  message?: string
}

export function rateLimit(opts: RateLimitOptions) {
  const message = opts.message || 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.'
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const routeKey = `${req.baseUrl}${req.path}`
    const okByIp = hit(`ip:${ip}:${routeKey}`, opts.windowMs, opts.max)

    let okByBodyKey = true
    if (opts.bodyKeyField) {
      const raw = (req.body as Record<string, unknown> | undefined)?.[opts.bodyKeyField]
      if (typeof raw === 'string' && raw) {
        okByBodyKey = hit(`key:${routeKey}:${raw.toLowerCase()}`, opts.windowMs, opts.max)
      }
    }

    if (!okByIp || !okByBodyKey) {
      res.status(429).json({ success: false, error: message })
      return
    }
    next()
  }
}
