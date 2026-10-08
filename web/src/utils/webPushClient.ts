import api from '../services/api'

/**
 * Bật/tắt Web Push trên trình duyệt này (ADR-0010). Cần: service worker đã đăng ký (public/sw.js, chỉ ở production),
 * quyền Notification, và khoá VAPID công khai từ server (GET /push/public-key). iPhone chỉ hỗ trợ khi đã thêm web
 * vào Màn hình chính (iOS 16.4+).
 */
export type PushState =
  | 'unsupported'    // trình duyệt không có Push/Notification/service worker
  | 'ios-needs-install' // iPhone/iPad: phải thêm vào Màn hình chính trước
  | 'server-off'     // máy chủ chưa cấu hình VAPID
  | 'denied'         // người dùng đã chặn thông báo trong trình duyệt
  | 'off'            // có thể bật
  | 'on'             // đã bật trên thiết bị này

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

const isIosDevice = (): boolean => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const isInstalled = (): boolean => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null
  // Trả null nếu chưa có service worker (dev server) thay vì treo mãi ở navigator.serviceWorker.ready
  const existing = await navigator.serviceWorker.getRegistration()
  return existing ?? null
}

async function fetchPublicKey(): Promise<{ enabled: boolean; key: string | null }> {
  try {
    const res = await api.get<{ success: boolean; data: { enabled: boolean; public_key: string | null } }>('/push/public-key')
    return { enabled: res.data.data.enabled, key: res.data.data.public_key }
  } catch {
    return { enabled: false, key: null }
  }
}

export async function getPushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIosDevice() && !isInstalled() ? 'ios-needs-install' : 'unsupported'
  }
  if (isIosDevice() && !isInstalled()) return 'ios-needs-install'
  if (!(await fetchPublicKey()).enabled) return 'server-off'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await getRegistration()
  // Service worker chưa đăng ký → vẫn có thể bật (enablePush sẽ đăng ký tự động)
  if (!reg) return 'off'
  const sub = await reg.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

/** Xin quyền + đăng ký; trả trạng thái mới. Ném lỗi nếu máy chủ từ chối. */
export async function enablePush(): Promise<PushState> {
  const { enabled, key } = await fetchPublicKey()
  if (!enabled || !key) return 'server-off'
  // Tự đăng ký service worker nếu chưa có — sw.js phải có trong public/ (bỏ qua ở dev server)
  let reg = await getRegistration()
  if (!reg) {
    try {
      reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      await navigator.serviceWorker.ready
    } catch {
      return 'unsupported'
    }
  }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'
  const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) })
  const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
  await api.post('/push/subscribe', { endpoint: json.endpoint, keys: json.keys })
  return 'on'
}

export async function disablePush(): Promise<PushState> {
  const reg = await getRegistration()
  const sub = reg ? await reg.pushManager.getSubscription() : null
  if (sub) {
    try { await api.delete('/push/subscribe', { data: { endpoint: sub.endpoint } }) } catch { /* vẫn huỷ ở trình duyệt */ }
    await sub.unsubscribe()
  }
  return 'off'
}
