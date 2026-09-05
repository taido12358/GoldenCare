import {AxiosError} from 'axios';

/**
 * Rút thông điệp lỗi thân thiện tiếng Việt để hiển thị trực tiếp cho người dùng
 * (đặc biệt màn hình elder) — ưu tiên message server trả về (đã là tiếng Việt,
 * vd "Không tìm thấy kỷ niệm"), KHÔNG bao giờ dùng thẳng `err.message` của axios
 * (vd "Network Error", "timeout of 10000ms exceeded") vì đó là chuỗi kỹ thuật
 * tiếng Anh, không phù hợp hiển thị cho người già.
 */
export function getFriendlyErrorMessage(
  err: unknown,
  fallback = 'Có lỗi xảy ra. Vui lòng thử lại.',
): string {
  const axiosErr = err as AxiosError<{error?: string}>;
  const serverMessage = axiosErr?.response?.data?.error;
  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    return serverMessage;
  }
  return fallback;
}
