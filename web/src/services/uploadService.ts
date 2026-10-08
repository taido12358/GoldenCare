import { useAuthStore } from '../store/useAuthStore'

/**
 * PUT nội dung file (nhị phân) lên presigned upload_url (`POST /upload/presigned` trả về).
 * Route PUT /v1/upload/:filename yêu cầu đăng nhập (đối chiếu người tạo presigned URL) — phải gửi
 * kèm access token. Dùng `fetch` thay vì `api` (axios) vì body là Blob nhị phân, không phải JSON.
 * Trước đây có 4 nơi (MemoryDetailPage, BMIPage, ProfilePage, MedicationPage) tự lặp lại đoạn
 * `fetch(upload_url, {...})` không kèm token — gom về đây để sửa 1 chỗ áp dụng cho cả 4.
 */
export async function putToPresignedUrl(uploadUrl: string, blob: Blob, contentType = 'image/jpeg'): Promise<void> {
  const token = useAuthStore.getState().accessToken
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    body: blob,
    headers: {
      'Content-Type': contentType,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!res.ok) {
    throw new Error(`Tải ảnh lên thất bại (HTTP ${res.status})`)
  }
}
