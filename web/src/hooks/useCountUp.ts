import { useEffect, useRef, useState } from 'react'

/**
 * Đếm số chạy mượt tới `value` mỗi khi nó đổi (dùng cho stat tile/dashboard) — tự tắt
 * animation nếu người dùng bật "prefers-reduced-motion" hoặc trình duyệt không hỗ trợ.
 */
export function useCountUp(value: number, durationMs = 600, from?: number): number {
  const [display, setDisplay] = useState(from ?? value)
  const prevRef = useRef(from ?? value)

  useEffect(() => {
    const from = prevRef.current
    const to = value
    prevRef.current = value
    if (from === to) return
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(to)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min((now - start) / durationMs, 1)
      const eased = 1 - (1 - t) ** 3
      setDisplay(Math.round(from + (to - from) * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, durationMs])

  return display
}
