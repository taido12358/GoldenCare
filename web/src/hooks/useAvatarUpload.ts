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

  const upload = async (file: File | undefined): Promise<boolean> => {
    if (!file || !user) return false
    setUploading(true)
    setError('')
    try {
      const { thumbnail, outputType, outputExt } = await resizePhotoForUpload(file)
      const presigned = await memoryService.getPresignedUrl({
        file_name: `avatar${outputExt}`,
        file_size_bytes: thumbnail.blob.size,
        content_type: outputType,
      })
      const { upload_url, public_url } = presigned.data.data
      await putToPresignedUrl(upload_url, thumbnail.blob, outputType)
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

  return { upload, uploading, error, clearError: () => setError('') }
}
