import { memoryService, type Photo } from './memoryService'
import { putToPresignedUrl } from './uploadService'
import { resizePhotoForUpload } from '../utils/imageResize'
import { LIMITS } from '../config/constants'

/**
 * Tải một ảnh vào kỷ niệm: nén thành 2 cỡ (thumbnail cho lưới, full cho xem chi tiết) → xin 2 URL ký sẵn →
 * đẩy lên kho → lưu thông tin ảnh. Dùng chung cho Chi tiết kỷ niệm và form Tạo kỷ niệm.
 * Ném lỗi (thông điệp tiếng Việt) nếu ảnh quá lớn hoặc một bước thất bại.
 */
export async function uploadPhotoToMemory(familyId: string, memoryId: string, file: File): Promise<Photo> {
  if (file.size > LIMITS.maxPhotoSizeMb * 1024 * 1024) throw new Error(`vượt quá ${LIMITS.maxPhotoSizeMb}MB`)
  const { thumbnail, full } = await resizePhotoForUpload(file)
  const baseName = file.name.replace(/\.[^.]+$/, '')
  const [thumbPre, fullPre] = await Promise.all([
    memoryService.getPresignedUrl({ family_id: familyId, file_name: `${baseName}_thumb.jpg`, file_size_bytes: thumbnail.blob.size, content_type: 'image/jpeg' }),
    memoryService.getPresignedUrl({ family_id: familyId, file_name: `${baseName}_full.jpg`, file_size_bytes: full.blob.size, content_type: 'image/jpeg' }),
  ])
  await Promise.all([
    putToPresignedUrl(thumbPre.data.data.upload_url, thumbnail.blob),
    putToPresignedUrl(fullPre.data.data.upload_url, full.blob),
  ])
  const res = await memoryService.savePhotoMetadata(familyId, memoryId, {
    original_url: fullPre.data.data.public_url,
    thumbnail_url: thumbPre.data.data.public_url,
    file_size_bytes: thumbnail.blob.size + full.blob.size,
  })
  return res.data.data.photo
}
