import path from 'path'
import fs from 'fs'
import { queryOne } from '../config/db'
import { IMAGE_EXTENSIONS, AUDIO_EXTENSIONS } from '../config/uploadTypes'

export interface UploadedFile { fileName: string; fullPath: string; ext: string }

/**
 * Chuyển URL công khai `${PUBLIC_BASE_URL}/static/<file>` thành đường dẫn file trong uploads/.
 * Trả null nếu URL không phải file của CHÍNH máy chủ này (chặn URL ngoài/nội bộ — SSRF) hoặc tên file
 * không an toàn. Đọc biến môi trường tại thời điểm gọi để test được.
 */
export function localUploadFromUrl(url: unknown): UploadedFile | null {
  if (typeof url !== 'string' || url.length > 500) return null
  const base = (process.env.PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
  const prefix = `${base}/static/`
  if (!url.startsWith(prefix)) return null
  const fileName = url.slice(prefix.length)
  // Chỉ tên file trơn: không thư mục con, không query/fragment, không ký tự lạ.
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/.test(fileName) || fileName !== path.basename(fileName)) return null
  const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
  const fullPath = path.join(uploadsDir, fileName)
  if (path.dirname(fullPath) !== uploadsDir) return null
  return { fileName, fullPath, ext: path.extname(fileName).toLowerCase() }
}

/**
 * File phải do CHÍNH `userId` xin upload (có dòng `upload_tokens.created_by = userId`), đúng loại
 * (`image`/`audio`) và còn trên đĩa. Chặn việc dùng file của người/gia đình khác bằng cách đoán tên file (F-018).
 */
export async function findOwnUpload(url: unknown, userId: string, kind: 'image' | 'audio'): Promise<UploadedFile | null> {
  const f = localUploadFromUrl(url)
  if (!f) return null
  const allowed = kind === 'image' ? IMAGE_EXTENSIONS : AUDIO_EXTENSIONS
  if (!allowed.has(f.ext)) return null
  const token = await queryOne<{ created_by: string | null }>('SELECT created_by FROM upload_tokens WHERE file_name=?', [f.fileName])
  if (!token || token.created_by !== userId) return null
  if (!fs.existsSync(f.fullPath)) return null
  return f
}
