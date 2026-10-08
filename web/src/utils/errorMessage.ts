import type { AxiosError } from 'axios'

/**
 * Rút thông điệp lỗi thân thiện tiếng Việt để hiển thị trực tiếp cho người dùng — ưu tiên
 * message server trả về (đã là tiếng Việt, vd "Không tìm thấy sự kiện"), KHÔNG bao giờ dùng
 * thẳng `err.message` của axios (vd "Network Error", "timeout of 15000ms exceeded") vì đó là
 * chuỗi kỹ thuật tiếng Anh, không phù hợp hiển thị cho người dùng cuối.
 */
export function getFriendlyErrorMessage(
  err: unknown,
  fallback = 'Có lỗi xảy ra. Vui lòng thử lại.',
): string {
  const axiosErr = err as AxiosError<{ error?: string }>
  const serverMessage = axiosErr?.response?.data?.error
  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    return serverMessage
  }
  // Không có phản hồi từ server: mất mạng hoặc quá thời gian chờ — nguyên nhân khác hẳn "lỗi chức năng".
  if (axiosErr?.isAxiosError && !axiosErr.response) {
    return axiosErr.code === 'ECONNABORTED'
      ? 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.'
      : 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng rồi thử lại.'
  }
  const status = axiosErr?.response?.status
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.'
  if (status && status >= 500) return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.'
  return fallback
}

/**
 * Số giây còn phải chờ khi bị chặn 429 (rate limit) — server trả kèm `retry_after_seconds` trong
 * body lỗi (xem `server/src/middleware/rateLimit.ts`). Dùng để hiển thị đồng hồ đếm ngược thay vì
 * chỉ một dòng lỗi tĩnh khiến người dùng bấm gửi lại liên tục vô ích trong lúc vẫn còn bị chặn.
 */
export function getRetryAfterSeconds(err: unknown): number | null {
  const axiosErr = err as AxiosError<{ retry_after_seconds?: number }>
  const seconds = axiosErr?.response?.data?.retry_after_seconds
  return typeof seconds === 'number' && seconds > 0 ? seconds : null
}
