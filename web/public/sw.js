/* Golden Memories — Service Worker for Web Push Notifications */
/* Chạy ngoài React — không import bất kỳ thứ gì từ src/ */

self.addEventListener('push', (event) => {
  if (!event.data) return
  let payload
  try { payload = event.data.json() } catch { payload = { title: 'Golden Memories', body: event.data.text() } }

  const title = payload.title || 'Golden Memories'
  const options = {
    body: payload.body || '',
    icon: '/icon-gm-192.png',
    data: payload.data || { url: payload.url || '/' },
    tag: payload.tag || 'golden-memories',
    renotify: payload.renotify !== undefined ? !!payload.renotify : true,
    requireInteraction: !!payload.requireInteraction,
    vibrate: [200, 100, 200],
    actions: payload.actions || [],
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || '/'
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(url)
          return client.focus()
        }
      }
      if (clients.openWindow) return clients.openWindow(url)
    })
  )
})

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(clients.claim()))
