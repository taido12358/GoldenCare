import { useCallback, useState } from 'react'
import { cacheGet, cacheSet } from '../utils/pageCache'

/**
 * `useState` nhưng khởi tạo từ bộ nhớ đệm trang (nếu có) và mỗi lần `set` ghi lại vào đó — để quay lại trang
 * hiện ngay dữ liệu lần trước. Chỉ gọi `set` với dữ liệu tải THÀNH CÔNG (đừng ghi giá trị rỗng do lỗi mạng).
 * Xem `utils/pageCache.ts` về thời điểm đệm bị xoá.
 */
export function useCachedState<T>(key: string, initial: T): readonly [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => cacheGet<T>(key) ?? initial)
  const set = useCallback((next: T) => { cacheSet(key, next); setValue(next) }, [key])
  return [value, set] as const
}
