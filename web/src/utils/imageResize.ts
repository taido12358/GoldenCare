/**
 * Nén ảnh phía client bằng Canvas trước khi upload (không cần thư viện ngoài).
 * Mirror quy tắc đã áp dụng ở app di động (`src/services/photoService.ts`):
 * thumbnail nhỏ cho lưới/danh sách + full cho xem chi tiết — tránh việc web tải
 * nguyên ảnh gốc cho mọi kích thước hiển thị.
 */

export interface ResizedImage {
  blob: Blob
  width: number
  height: number
}

export interface ResizedPhotoSet {
  thumbnail: ResizedImage
  full: ResizedImage
}

const THUMBNAIL_MAX_WIDTH = 400 // đủ nét cho lưới 2-3 cột trên màn hình retina
const FULL_MAX_WIDTH = 1600 // đủ cho xem chi tiết/lightbox, không cần ảnh gốc chụp
const THUMBNAIL_QUALITY = 0.75
const FULL_QUALITY = 0.85

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Không đọc được ảnh'))
    img.src = URL.createObjectURL(file)
  })
}

function resizeToBlob(img: HTMLImageElement, maxWidth: number, quality: number): Promise<ResizedImage> {
  const scale = Math.min(1, maxWidth / img.naturalWidth) // chỉ thu nhỏ, không phóng to
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Không tạo được canvas để nén ảnh'))
  ctx.drawImage(img, 0, 0, width, height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve({ blob, width, height }) : reject(new Error('Không nén được ảnh'))),
      'image/jpeg',
      quality,
    )
  })
}

/** Nén 1 ảnh gốc thành 2 bản: thumbnail (lưới/list) + full (xem chi tiết). */
export async function resizePhotoForUpload(file: File): Promise<ResizedPhotoSet> {
  const img = await loadImage(file)
  try {
    const [thumbnail, full] = await Promise.all([
      resizeToBlob(img, THUMBNAIL_MAX_WIDTH, THUMBNAIL_QUALITY),
      resizeToBlob(img, FULL_MAX_WIDTH, FULL_QUALITY),
    ])
    return { thumbnail, full }
  } finally {
    URL.revokeObjectURL(img.src)
  }
}
