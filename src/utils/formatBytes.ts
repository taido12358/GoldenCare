/** Định dạng dung lượng lưu trữ đọc được (KB/MB/GB) thay vì số MB nguyên thô — dùng chung cho
 * mọi màn hiển thị dung lượng gói cước, tránh mỗi nơi tự định dạng khác nhau. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {return `${Math.round(bytes / 1024)} KB`;}
  if (bytes < 1024 * 1024 * 1024) {return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;}
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
