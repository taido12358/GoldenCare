import { Router, Request, Response } from 'express'
import path from 'path'
import fs from 'fs'
import { queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { logger } from '../utils/logger'

const router = Router()

// Giới hạn kích thước file — đủ rộng cho ảnh full 1080px + thumbnail (theo business rule nén ảnh
// trước upload ở client), nhưng chặn được việc gửi file khổng lồ làm đầy ổ đĩa server.
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024 // 15MB

// PUT /v1/upload/:filename — nhận raw body (kiểu presigned PUT).
// Trước đây route này KHÔNG có requireAuth, không giới hạn kích thước, không kiểm tra Content-Type,
// và không đối chiếu với bản ghi `upload_tokens` đã tạo ở bước presigned (POST /v1/upload/presigned)
// — bất kỳ ai (kể cả chưa đăng nhập) có thể PUT file bất kỳ dung lượng/loại nào lên server công khai.
router.put('/:filename', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const safe = path.basename(req.params.filename) // tránh path traversal

  const token = await queryOne<{ file_name: string; created_by: string | null; expires_at: string }>(
    'SELECT file_name, created_by, expires_at FROM upload_tokens WHERE file_name=? AND expires_at > NOW()',
    [safe],
  )
  if (!token) {
    res.status(403).json({ success: false, error: 'Liên kết tải lên không hợp lệ hoặc đã hết hạn' })
    return
  }
  if (token.created_by && token.created_by !== req.user!.id) {
    res.status(403).json({ success: false, error: 'Liên kết tải lên này không thuộc về bạn' })
    return
  }

  // Whitelist rõ ràng thay vì chỉ check startsWith('image/') — 'image/svg+xml' cũng bắt đầu bằng
  // "image/" nhưng SVG có thể chứa <script>/onload, browser thực thi khi mở link trực tiếp (stored
  // XSS). Xem chú thích ALLOWED_UPLOAD_EXTENSIONS ở memory.ts POST /presigned (chặn từ gốc bằng đuôi
  // file) — whitelist Content-Type ở đây là lớp phòng thủ thứ 2 cho cùng lỗ hổng.
  const contentType = req.headers['content-type'] || ''
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(contentType)) {
    res.status(415).json({ success: false, error: 'Chỉ chấp nhận file ảnh JPEG/PNG/WEBP' })
    return
  }
  const contentLength = parseInt(String(req.headers['content-length'] || '0'), 10)
  if (contentLength && contentLength > MAX_UPLOAD_BYTES) {
    res.status(413).json({ success: false, error: 'File quá lớn (tối đa 15MB)' })
    return
  }

  const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })

  const dest = path.join(uploadsDir, safe)
  const stream = fs.createWriteStream(dest)

  // Chặn kiểu "Content-Length giả/không gửi" — tự đếm số byte thực nhận, huỷ nếu vượt giới hạn
  // (không dựa 100% vào header Content-Length do client có thể không gửi đúng).
  let received = 0
  let aborted = false
  req.on('data', (chunk: Buffer) => {
    received += chunk.length
    if (!aborted && received > MAX_UPLOAD_BYTES) {
      aborted = true
      stream.destroy()
      req.destroy()
      fs.unlink(dest, () => {})
      if (!res.headersSent) res.status(413).json({ success: false, error: 'File quá lớn (tối đa 15MB)' })
    }
  })

  req.pipe(stream)
  stream.on('finish', () => {
    if (!aborted) res.status(200).send('OK')
  })
  stream.on('error', (err) => {
    logger.error('[UPLOAD ERROR]', err)
    if (!res.headersSent) res.status(500).json({ success: false, error: 'Lưu file thất bại' })
  })
})

export default router
