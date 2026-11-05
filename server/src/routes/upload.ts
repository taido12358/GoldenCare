import { Router, Request, Response } from 'express'
import path from 'path'
import fs from 'fs'
import { queryOne } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { logger } from '../utils/logger'
import { MAX_UPLOAD_BYTES, baseContentType, contentTypeMatchesKind, kindOfExtension } from '../config/uploadTypes'

const router = Router()

// Giới hạn kích thước file — đủ rộng cho ảnh full 1080px + thumbnail (theo business rule nén ảnh
// trước upload ở client), nhưng chặn được việc gửi file khổng lồ làm đầy ổ đĩa server.
// (MAX_UPLOAD_BYTES = 15MB — xem config/uploadTypes.ts; ghi âm 10 phút opus chỉ vài MB)

/**
 * Kiểm tra magic bytes của file ảnh — phòng trường hợp client gửi file giả mạo Content-Type
 * (ví dụ file .txt đổi tên thành .png rồi PUT với Content-Type: image/png).
 * Chỉ áp dụng cho ảnh; audio không kiểm tra ở đây (codec container đa dạng hơn).
 */
function imageSignatureOk(ct: string, firstBytes: Buffer): boolean {
  if (firstBytes.length < 4) return false
  switch (ct) {
    case 'image/jpeg':
    case 'image/jpg':
      return firstBytes[0] === 0xFF && firstBytes[1] === 0xD8 && firstBytes[2] === 0xFF
    case 'image/png':
      return (
        firstBytes.length >= 8 &&
        firstBytes[0] === 0x89 && firstBytes[1] === 0x50 &&
        firstBytes[2] === 0x4E && firstBytes[3] === 0x47 &&
        firstBytes[4] === 0x0D && firstBytes[5] === 0x0A &&
        firstBytes[6] === 0x1A && firstBytes[7] === 0x0A
      )
    case 'image/webp':
      return (
        firstBytes.length >= 12 &&
        firstBytes[0] === 0x52 && firstBytes[1] === 0x49 && // 'RI'
        firstBytes[2] === 0x46 && firstBytes[3] === 0x46 && // 'FF'
        firstBytes[8] === 0x57 && firstBytes[9] === 0x45 && // 'WE'
        firstBytes[10] === 0x42 && firstBytes[11] === 0x50   // 'BP'
      )
    case 'image/gif':
      // GIF87a = 47 49 46 38 37 61, GIF89a = 47 49 46 38 39 61 — "GIF8" khớp cả hai
      return firstBytes[0] === 0x47 && firstBytes[1] === 0x49 &&
             firstBytes[2] === 0x46 && firstBytes[3] === 0x38
    default:
      return false
  }
}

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
  if (!token.created_by || token.created_by !== req.user!.id) {
    res.status(403).json({ success: false, error: 'Liên kết tải lên này không thuộc về bạn' })
    return
  }

  // Whitelist rõ ràng thay vì chỉ check startsWith('image/') — 'image/svg+xml' cũng bắt đầu bằng
  // "image/" nhưng SVG có thể chứa <script>/onload, browser thực thi khi mở link trực tiếp (stored
  // XSS). Xem chú thích ALLOWED_UPLOAD_EXTENSIONS ở memory.ts POST /presigned (chặn từ gốc bằng đuôi
  // file) — whitelist Content-Type ở đây là lớp phòng thủ thứ 2 cho cùng lỗ hổng.
  // Loại nội dung phải KHỚP đuôi file đã cấp ở bước presigned: ảnh (.jpg/.png/.webp) chỉ nhận image/*, ghi âm
  // (.webm/.m4a/.ogg — "Kể chuyện", ADR-0010) chỉ nhận audio/* đã liệt kê. Tham số codecs (audio/webm;codecs=opus) được bỏ khi so sánh.
  const kind = kindOfExtension(path.extname(safe))
  const contentType = baseContentType(req.headers['content-type'])
  if (!kind || !contentTypeMatchesKind(contentType, kind)) {
    res.status(415).json({ success: false, error: kind === 'audio' ? 'Chỉ chấp nhận file ghi âm WEBM/M4A/OGG' : 'Chỉ chấp nhận file ảnh JPEG/PNG/WEBP/GIF' })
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

  // Chặn kiểu "Content-Length giả/không gửi" — tự đếm byte thực nhận, huỷ nếu vượt giới hạn.
  // Đồng thời kiểm tra magic bytes (chỉ với ảnh) để phát hiện file giả mạo Content-Type.
  // Buffer tích lũy đủ 12 bytes trước khi kiểm tra vì WebP cần 12, PNG cần 8 — chunk đầu tiên
  // có thể nhỏ hơn trên mạng chậm hoặc scripted client, gây false-positive 415.
  const MAGIC_NEEDED = 12
  let received = 0
  let aborted = false
  let magicPassed = kind !== 'image'  // audio bỏ qua kiểm tra magic bytes
  let magicBuf = Buffer.alloc(0)      // tích lũy bytes cho magic check

  const abort = (status: number, msg: string) => {
    if (aborted) return
    aborted = true
    stream.destroy()
    fs.unlink(dest, () => {})
    if (!res.headersSent) res.status(status).json({ success: false, error: msg })
    req.destroy() // sau khi response đã được ghi vào buffer — tránh ERR_CONNECTION_RESET ở client
  }

  req.on('data', (chunk: Buffer) => {
    if (aborted) return
    received += chunk.length
    if (received > MAX_UPLOAD_BYTES) { abort(413, 'File quá lớn (tối đa 15MB)'); return }

    if (!magicPassed) {
      // Tích lũy bytes cho đến khi đủ MAGIC_NEEDED để kiểm tra signature
      magicBuf = Buffer.concat([magicBuf, chunk])
      if (magicBuf.length < MAGIC_NEEDED) return // chưa đủ — chờ chunk tiếp theo
      if (!imageSignatureOk(contentType, magicBuf.subarray(0, MAGIC_NEEDED))) {
        abort(415, 'Nội dung file không khớp định dạng ảnh được khai báo')
        return
      }
      magicPassed = true
      // Flush toàn bộ bytes đã tích lũy vào stream rồi tiếp tục như thường
      const canContinue = stream.write(magicBuf)
      magicBuf = Buffer.alloc(0)
      if (!canContinue) req.pause()
      return
    }

    const canContinue = stream.write(chunk)
    if (!canContinue) req.pause()
  })

  stream.on('drain', () => req.resume())
  req.on('end', () => { if (!aborted) stream.end() })
  req.on('error', (err) => { logger.error('[UPLOAD REQUEST ERROR]', err); abort(500, 'Lỗi khi nhận file') })

  stream.on('finish', () => {
    if (!aborted) res.status(200).send('OK')
  })
  stream.on('error', (err) => {
    logger.error('[UPLOAD WRITE ERROR]', err)
    if (!res.headersSent) res.status(500).json({ success: false, error: 'Lưu file thất bại' })
  })
})

export default router
