/**
 * Cài web ra màn hình chính (PWA).
 * Chrome/Android bắn `beforeinstallprompt` MỘT lần rất sớm → phải bắt ngay lúc khởi động (main.tsx), không
 * đợi tới khi component hiện. iPhone/Safari không có sự kiện này — chỉ hướng dẫn thủ công (Chia sẻ → Thêm vào MH chính).
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = (): void => { listeners.forEach(l => l()) }

export function captureInstallPrompt(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => { deferred = null; notify() })
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Đang chạy như ứng dụng đã cài (không phải tab trình duyệt). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  // iPadOS 13+ tự nhận là Mac nhưng có màn hình cảm ứng
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

export function canPromptInstall(): boolean { return deferred !== null }

/** Hiện hộp thoại cài của trình duyệt (chỉ khi có `beforeinstallprompt`). Trả true nếu người dùng đồng ý. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const ev = deferred
  deferred = null
  notify()
  await ev.prompt()
  const { outcome } = await ev.userChoice
  return outcome === 'accepted'
}
