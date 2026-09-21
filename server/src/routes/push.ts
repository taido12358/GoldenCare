import { Router, Request, Response } from 'express'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { getPublicKey, isAllowedPushEndpoint, isPushEnabled, removeSubscription, saveSubscription } from '../services/webPush'

const router = Router()
const subscribeLimiter = rateLimit({ windowMs: 10 * 60_000, max: 30, message: 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.' })

// GET /v1/push/public-key — khoá công khai VAPID để trình duyệt tạo subscription. enabled=false → ẩn nút "Bật thông báo".
router.get('/public-key', (_req: Request, res: Response): void => {
  res.json({ success: true, data: { enabled: isPushEnabled(), public_key: isPushEnabled() ? getPublicKey() : null } })
})

// POST /v1/push/subscribe { endpoint, keys: { p256dh, auth } } — đăng ký nhận thông báo đẩy trên thiết bị này.
router.post('/subscribe', requireAuth, subscribeLimiter, async (req: Request, res: Response): Promise<void> => {
  if (!isPushEnabled()) { res.status(503).json({ success: false, error: 'Thông báo đẩy chưa được bật trên máy chủ' }); return }
  const b = req.body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
  if (!isAllowedPushEndpoint(b.endpoint)) { res.status(400).json({ success: false, error: 'Địa chỉ thông báo không hợp lệ' }); return }
  const p256dh = b.keys?.p256dh
  const auth = b.keys?.auth
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || !p256dh || !auth || p256dh.length > 255 || auth.length > 255) {
    res.status(400).json({ success: false, error: 'Khoá thông báo không hợp lệ' }); return
  }
  await saveSubscription(req.user!.id, { endpoint: b.endpoint, keys: { p256dh, auth } }, req.headers['user-agent'] ?? null)
  res.status(201).json({ success: true, data: { subscribed: true } })
})

// DELETE /v1/push/subscribe { endpoint } — tắt thông báo đẩy trên thiết bị này (chỉ subscription của chính mình).
router.delete('/subscribe', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const endpoint = (req.body as { endpoint?: unknown })?.endpoint
  if (typeof endpoint !== 'string' || !endpoint) { res.status(400).json({ success: false, error: 'endpoint là bắt buộc' }); return }
  await removeSubscription(req.user!.id, endpoint)
  res.json({ success: true, data: { subscribed: false } })
})

export default router
