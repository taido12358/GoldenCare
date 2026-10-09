import { useEffect, useRef } from 'react'

/**
 * Gọi `fn` định kỳ để màn hình "gần như realtime" mà không cần WebSocket: dừng khi tab bị ẩn, và gọi ngay một lần
 * khi tab hiện lại / có mạng trở lại. `fn` luôn là bản mới nhất (không phải đăng ký lại bộ đếm khi nó đổi).
 */
export function usePolling(fn: () => void | Promise<void>, intervalMs: number, enabled = true) {
  const ref = useRef(fn)
  useEffect(() => { ref.current = fn })

  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setInterval> | null = null
    const run = () => { void ref.current() }
    const start = () => { if (!timer) timer = setInterval(run, intervalMs) }
    const stop = () => { if (timer) { clearInterval(timer); timer = null } }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') { run(); start() } else stop()
    }
    if (document.visibilityState === 'visible') start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', run)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', run)
    }
  }, [intervalMs, enabled])
}
