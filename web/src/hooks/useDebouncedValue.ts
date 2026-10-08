import { useEffect, useState } from 'react'

/**
 * Trả về bản debounce của `value` — chỉ đổi sau khi `value` đứng yên trong `delayMs`.
 * Trích từ 3 bản debounce tự chế giống hệt nhau ở GlobalSearchModal.tsx,
 * SearchEventsPage.tsx và AdminDashboardPage.tsx (mỗi nơi tự viết `useRef<setTimeout>`
 * + `useEffect` riêng) — dùng chung 1 hook để không phải chép lại logic mỗi lần cần
 * debounce input tìm kiếm.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
