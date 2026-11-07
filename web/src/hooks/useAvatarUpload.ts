import { useState } from 'react'
import { useAuthStore } from '../store/useAuthStore'
import { authService } from '../services/authService'
import { memoryService } from '../services/memoryService'
import { putToPresignedUrl } from '../services/uploadService'
import { resizePhotoForUpload } from '../utils/imageResize'
import { getFriendlyErrorMessage } from '../utils/errorMessage'

/**
 * Đổi ảnh đại diện — dùng chung cho trang thiết lập hồ sơ, hồ sơ cá nhân và thẻ người dùng.
 * Không cần đã có gia đình: `POST /upload/presigned` chỉ gắn file với người tải (server bỏ qua family_id).
 */
export function useAvatarUpload() {
  const { user, setUser } = useAuthStore()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  /** Upload ảnh gốc (tự resize thumbnail). */
  const upload = async (file: File | undefined): Promise<boolean> => {
    if (!file || !user) return false
    setUploading(true)
    setError('')
    try {
      const { thumbnail } = await resizePhotoForUpload(file)
      const presigned = await memoryService.getPresignedUrl({
        file_name: 'avatar.jpg',
        file_size_bytes: thumbnail.blob.size,
        content_type: 'image/jpeg',
      })
      const { upload_url, public_url } = presigned.data.data
      await putToPresignedUrl(upload_url, thumbnail.blob)
      const res = await authService.updateProfile({ avatar_url: public_url })
      setUser(res.data.data.user)
      return true
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể cập nhật ảnh đại diện'))
      return false
    } finally {
      setUploading(false)
    }
  }

  /** Upload Blob đã crop sẵn (bỏ qua bước resize). */
  const uploadBlob = async (blob: Blob): Promise<boolean> => {
    if (!user) return false
    setUploading(true)
    setError('')
    try {
      const presigned = await memoryService.getPresignedUrl({
        file_name: 'avatar.jpg',
        file_size_bytes: blob.size,
        content_type: 'image/jpeg',
      })
      const { upload_url, public_url } = presigned.data.data
      await putToPresignedUrl(upload_url, blob)
      const res = await authService.updateProfile({ avatar_url: public_url })
      setUser(res.data.data.user)
      return true
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể cập nhật ảnh đại diện'))
      return false
    } finally {
      setUploading(false)
    }
  }

  return { upload, uploadBlob, uploading, error, clearError: () => setError('') }
}
