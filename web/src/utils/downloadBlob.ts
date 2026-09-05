/**
 * Kích hoạt tải file (blob) về máy người dùng qua thẻ `<a download>` tạm — không cần
 * thư viện ngoài. Dùng cho xuất `.ics` (Giai đoạn C, mục 9 của
 * docs/project/ui-ux-upgrade-plan.md) và các file tải về khác trong tương lai.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // Giải phóng object URL sau khi trình duyệt đã bắt đầu tải — trễ nhẹ để Safari kịp xử lý click.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
