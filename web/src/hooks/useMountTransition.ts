import { useEffect, useState } from 'react'

/**
 * Giữ component mount thêm `exitDurationMs` sau khi `isOpen` chuyển false, để kịp chạy
 * animation "đóng" (fade-out/scale-out) thay vì biến mất đột ngột — dùng cho mọi overlay
 * điều khiển bằng 1 boolean từ cha (Modal, GlobalSearchModal, OnboardingTour...). Cha vẫn
 * luôn render component (không bọc `{isOpen && <...>}`) — `shouldRender` mới là cái quyết
 * định có return null hay không.
 */
export function useMountTransition(isOpen: boolean, exitDurationMs = 200) {
  const [shouldRender, setShouldRender] = useState(isOpen)

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true)
    } else if (shouldRender) {
      const timer = setTimeout(() => setShouldRender(false), exitDurationMs)
      return () => clearTimeout(timer)
    }
  }, [isOpen, exitDurationMs, shouldRender])

  return { shouldRender, isExiting: shouldRender && !isOpen }
}
