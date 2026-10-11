/**
 * Nén ảnh phía client bằng Canvas trước khi upload (không cần thư viện ngoài).
 * Mirror quy tắc đã áp dụng ở app di động (`src/services/photoService.ts`):
 * thumbnail nhỏ cho lưới/danh sách + full cho xem chi tiết — tránh việc web tải
 * nguyên ảnh gốc cho mọi kích thước hiển thị.
 *
 * Dùng createImageBitmap({ imageOrientation: 'from-image' }) để tự động áp dụng
 * EXIF rotation — ảnh chụp dọc trên điện thoại không bị xoay ngang khi upload.
 * Hỗ trợ Chrome 52+, Firefox 93+, Safari 15+. Fallback về <img> cho trình duyệt cũ.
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

function bitmapToBlob(bmp: ImageBitmap, maxWidth: number, quality: number): Promise<ResizedImage> {
  const scale = Math.min(1, maxWidth / bmp.width)
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Không tạo được canvas để nén ảnh'))
  ctx.drawImage(bmp, 0, 0, w, h)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve({ blob, width: w, height: h }) : reject(new Error('Không nén được ảnh'))),
      'image/jpeg',
      quality,
    )
  })
}

async function loadAsBitmap(file: File): Promise<ImageBitmap> {
  // createImageBitmap với imageOrientation tự áp dụng EXIF rotation (ảnh điện thoại không bị xoay).
  // Hỗ trợ HEIC trên Safari iOS (iOS tự convert HEIC→JPEG khi chọn từ thư viện ảnh),
  // WebP trên Android Chrome, và mọi định dạng phổ biến.
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
    } catch {
      // Fallback nếu định dạng file không được trình duyệt hỗ trợ trong createImageBitmap
    }
  }

  // Fallback: tải qua <img>, rồi chuyển sang ImageBitmap để vẽ canvas
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Không đọc được ảnh — thử chọn ảnh định dạng JPEG, PNG hoặc WebP.'))
      el.src = objectUrl
    })
    if (typeof createImageBitmap === 'function') {
      return await createImageBitmap(img)
    }
    // Trình duyệt không có createImageBitmap (rất cũ): vẽ thẳng img lên canvas tạm
    const tmp = document.createElement('canvas')
    tmp.width = img.naturalWidth
    tmp.height = img.naturalHeight
    tmp.getContext('2d')!.drawImage(img, 0, 0)
    return await createImageBitmap(tmp)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/** Nén 1 ảnh gốc thành 2 bản: thumbnail (lưới/list) + full (xem chi tiết). */
export async function resizePhotoForUpload(file: File): Promise<ResizedPhotoSet> {
  const bmp = await loadAsBitmap(file)
  try {
    const [thumbnail, full] = await Promise.all([
      bitmapToBlob(bmp, THUMBNAIL_MAX_WIDTH, THUMBNAIL_QUALITY),
      bitmapToBlob(bmp, FULL_MAX_WIDTH, FULL_QUALITY),
    ])
    return { thumbnail, full }
  } finally {
    bmp.close()
  }
}
