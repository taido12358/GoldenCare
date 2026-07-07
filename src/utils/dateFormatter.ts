/**
 * Shared date formatting utilities for display in Vietnamese UI.
 * All functions accept an ISO date string (YYYY-MM-DD or full ISO).
 */

/** Returns "D/M" — e.g. 5/3 */
export function formatShort(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Returns "DD/MM" with zero-padding — e.g. 05/03 */
export function formatMedium(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`;
}

/** Returns "DD/MM/YYYY" — e.g. 05/03/2025 */
export function formatFull(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
}

/**
 * "YYYY-MM-DD" theo GIỜ ĐỊA PHƯƠNG — dùng cho record_date gửi lên server.
 * KHÔNG dùng `toISOString().slice(0,10)`: đó là ngày UTC, ở VN (UTC+7) từ 0h–7h sáng
 * sẽ ra ngày hôm qua → dữ liệu ghi/đọc lệch nhau 1 ngày.
 */
export function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Hôm nay "YYYY-MM-DD" theo giờ địa phương. */
export function todayYMD(): string {
  return toYMD(new Date());
}
