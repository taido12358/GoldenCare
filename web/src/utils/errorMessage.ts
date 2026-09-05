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
  return fallback
}
