/**
 * Nén ảnh phía client bằng Canvas trước khi upload (không cần thư viện ngoài).
 * Mirror quy tắc đã áp dụng ở app di động (`src/services/photoService.ts`):
 * thumbnail nhỏ cho lưới/danh sách + full cho xem chi tiết.
 *
 * Hai path:
 * 1. createImageBitmap({ imageOrientation: 'from-image' }) — Chrome 52+, FF 93+, Safari 15+.
 *    Tự áp dụng EXIF rotation; hỗ trợ HEIC trên Safari (iOS convert HEIF→JPEG khi chọn từ Photos,
 *    nhưng nếu chọn từ Files app thì file vẫn là .heif → path này xử lý được trên Safari iOS).
 * 2. <img> + canvas trực tiếp — fallback cho HEIF trên Chrome iOS / trình duyệt không hỗ trợ.
 *    iOS WebKit tự áp EXIF rotation khi load vào <img> nên canvas nhận đúng chiều.
 *    Output luôn là JPEG nên server không cần nhận HEIC/HEIF.
 */

export interface ResizedImage {
  blob: Blob
  width: number
  height: number
}

export interface ResizedPhotoSet {
  thumbnail: ResizedImage
  full: ResizedImage
  /** Content-Type thực tế của blob được trả về — 'image/jpeg' hoặc 'image/gif' (GIF không qua resize). */
  outputType: 'image/jpeg' | 'image/gif'
  /** Đuôi file tương ứng để dùng khi xin presigned URL. */
  outputExt: '.jpg' | '.gif'
}

const THUMBNAIL_MAX_WIDTH = 400
const FULL_MAX_WIDTH = 1600
const THUMBNAIL_QUALITY = 0.75
const FULL_QUALITY = 0.85

function sourceToBlob(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxWidth: number,
  quality: number,
): Promise<ResizedImage> {
  const scale = Math.min(1, maxWidth / srcW)
  const w = Math.max(1, Math.round(srcW * scale))
  const h = Math.max(1, Math.round(srcH * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Không tạo được canvas để nén ảnh'))
  ctx.drawImage(source, 0, 0, w, h)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve({ blob, width: w, height: h }) : reject(new Error('Không nén được ảnh'))),
      'image/jpeg',
      quality,
    )
  })
}

/** Nén 1 ảnh gốc thành 2 bản: thumbnail (lưới/list) + full (xem chi tiết). */
export async function resizePhotoForUpload(file: File): Promise<ResizedPhotoSet> {
  // GIF passthrough — giữ nguyên để bảo toàn animation; canvas chỉ lấy frame đầu tiên.
  const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
  if (isGif) {
    const gifImage: ResizedImage = { blob: file, width: 0, height: 0 }
    return { thumbnail: gifImage, full: gifImage, outputType: 'image/gif', outputExt: '.gif' }
  }

  // Path 1: createImageBitmap — tự xử lý EXIF rotation, hỗ trợ HEIC trên Safari iOS
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      // Một số browser trả về bitmap 0×0 thay vì throw khi file không phải ảnh hợp lệ —
      // nếu để qua, sourceToBlob sẽ tạo JPEG 1×1 từ Math.max(1, NaN).
      if (bmp.width === 0 || bmp.height === 0) {
        bmp.close()
        throw new Error('Ảnh không hợp lệ (kích thước 0×0)')
      }
      try {
        const [thumbnail, full] = await Promise.all([
          sourceToBlob(bmp, bmp.width, bmp.height, THUMBNAIL_MAX_WIDTH, THUMBNAIL_QUALITY),
          sourceToBlob(bmp, bmp.width, bmp.height, FULL_MAX_WIDTH, FULL_QUALITY),
        ])
        return { thumbnail, full, outputType: 'image/jpeg', outputExt: '.jpg' }
      } finally {
        bmp.close()
      }
    } catch {
      // HEIF trên Chrome iOS/desktop hoặc định dạng không hỗ trợ → fallback
    }
  }

  // Path 2: <img> vẽ thẳng lên canvas — iOS WebKit (Safari + Chrome iOS) decode HEIC/HEIF natively,
  // đồng thời tự áp EXIF rotation khi load vào <img> nên canvas nhận đúng chiều.
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => {
        if (!el.naturalWidth || !el.naturalHeight) {
          reject(new Error('Không đọc được ảnh — thử chọn ảnh JPEG, PNG hoặc WebP.'))
        } else {
          resolve(el)
        }
      }
      el.onerror = () => reject(new Error('Không đọc được ảnh — thử chọn ảnh JPEG, PNG hoặc WebP.'))
      el.src = objectUrl
    })
    const [thumbnail, full] = await Promise.all([
      sourceToBlob(img, img.naturalWidth, img.naturalHeight, THUMBNAIL_MAX_WIDTH, THUMBNAIL_QUALITY),
      sourceToBlob(img, img.naturalWidth, img.naturalHeight, FULL_MAX_WIDTH, FULL_QUALITY),
    ])
    return { thumbnail, full, outputType: 'image/jpeg', outputExt: '.jpg' }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
