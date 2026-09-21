/* Golden Memories — service worker tối giản.
 * Mục tiêu: cài được như ứng dụng + mở nhanh + báo "chưa có mạng" thân thiện thay vì trang lỗi của trình duyệt.
 * KHÔNG cache API hay dữ liệu người dùng (sức khỏe, ảnh…): chỉ xử lý request CÙNG ORIGIN — API ở domain khác
 * (api.goldenmemories.vn) đi thẳng ra mạng, không đi qua cache.
 * Đổi CACHE khi sửa logic để dọn cache cũ. */
const CACHE = 'gm-shell-v1'
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.add(OFFLINE_URL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // API/ảnh domain khác: không đụng vào

  // Điều hướng trang: luôn thử mạng trước (index.html luôn mới sau mỗi lần deploy); mất mạng → trang "chưa có mạng".
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)))
    return
  }

  // File build có hash (/assets/…) không bao giờ đổi nội dung → cache-first, mở app nhanh và chạy được khi mạng chập chờn.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const hit = await cache.match(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res.ok) cache.put(req, res.clone())
        return res
      }),
    )
  }
})
