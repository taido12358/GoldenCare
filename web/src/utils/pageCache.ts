/**
 * Bộ nhớ đệm trong RAM cho dữ liệu các tab chính (Trang chủ, Lịch, Ảnh, Lời chúc, Sức khỏe).
 *
 * Mục đích: quay lại một tab đã xem thì hiện NGAY dữ liệu lần trước, trong lúc tải bản mới ở nền
 * (stale-while-revalidate) — thay vì vòng xoay chờ 1–2 lượt gọi API mỗi lần đổi tab. Chỉ dữ liệu "xem",
 * luôn được làm mới sau đó nên không thể lệch lâu; sửa/xoá trong trang vẫn cập nhật lại cache.
 *
 * Chỉ nằm trong bộ nhớ (không ghi localStorage): tắt tab là mất, và `clearPageCache()` được gọi khi
 * đăng xuất để máy dùng chung không lộ dữ liệu của người trước.
 */
const cache = new Map<string, unknown>()

export function cacheGet<T>(key: string): T | undefined {
  return cache.get(key) as T | undefined
}

export function cacheSet<T>(key: string, value: T): void {
  cache.set(key, value)
}

/** Xoá một nhóm khoá theo tiền tố (vd mọi lịch của một gia đình sau khi thêm/sửa/xoá sự kiện). */
export function cacheDeletePrefix(prefix: string): void {
  for (const k of Array.from(cache.keys())) if (k.startsWith(prefix)) cache.delete(k)
}

export function clearPageCache(): void {
  cache.clear()
}
