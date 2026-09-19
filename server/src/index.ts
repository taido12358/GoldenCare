import 'dotenv/config'
// Node ≥17 mặc định ưu tiên IPv6 khi phân giải DNS — trên máy chủ không có route IPv6
// (mini PC), kết nối ra smtp.gmail.com sẽ ENETUNREACH dù mạng IPv4 bình thường.
import dns from 'dns'
dns.setDefaultResultOrder('ipv4first')
import express from 'express'
// Express 4 không tự bắt Promise reject trong route handler async — thiếu dòng này,
// 1 lỗi DB trong bất kỳ route nào cũng sập toàn bộ process thay vì trả lỗi 500.
import 'express-async-errors'
import cors from 'cors'
import path from 'path'
import fs from 'fs'
import cron from 'node-cron'

import authRouter            from './routes/auth'
import familyRouter          from './routes/family'
import memoryRouter, { uploadPresignedRouter } from './routes/memory'
import calendarRouter        from './routes/calendar'
import eventExtrasRouter     from './routes/eventExtras'
import voiceReminderRouter, { ensureVoiceReminder } from './routes/voiceReminder'
import { greetingRouter, familyGreetingRouter } from './routes/greeting'
import healthRouter          from './routes/health'
import prescriptionRouter    from './routes/prescription'
import { subscriptionRouter, familySubRouter } from './routes/subscription'
import widgetRouter          from './routes/widget'
import uploadRouter          from './routes/upload'
import adminRouter           from './routes/admin'
import trackRouter           from './routes/track'
import { notificationRouter } from './routes/notification'
import searchRouter             from './routes/search'
import yearInReviewRouter       from './routes/yearInReview'
import { errorHandler }      from './middleware/errorHandler'
import { pool, query, queryOne } from './config/db'
import { ensureLogsForAllUsers, markOverdueAsMissed } from './services/medicationLogs'
import { downgradeExpiredSubscriptions } from './services/subscriptionExpiry'
import { todayISO, addDaysISO } from './utils/dateUtils'
import { expandOccurrences, RecurringEvent } from './utils/recurrence'
import { logger }            from './utils/logger'

const app  = express()
const PORT = parseInt(process.env.PORT || '3000')

// Chạy sau Cloudflare Tunnel / reverse proxy — cần "trust proxy" để req.ip lấy đúng IP thật của
// client (từ header X-Forwarded-For) thay vì luôn là IP của proxy. Rate-limit theo IP
// (middleware/rateLimit.ts) sẽ vô nghĩa nếu thiếu dòng này (mọi request trông như cùng 1 IP).
app.set('trust proxy', 1)

// ── Thư mục uploads ──────────────────────────────────────────────────────────
const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })

// ── Middleware ───────────────────────────────────────────────────────────────
// origin:'*' + credentials:true trước đây là tổ hợp KHÔNG hợp lệ theo spec CORS (trình duyệt từ
// chối gửi credentials khi Access-Control-Allow-Origin là wildcard) — và app không hề dùng cookie
// (chỉ Bearer token qua header), nên credentials không cần thiết. CORS_ALLOWED_ORIGINS (.env, phân
// tách bằng dấu phẩy) cho phép giới hạn về đúng domain web thật ở production; để trống = cho phép
// mọi origin (mặc định dev, và mobile app native không gửi Origin nên không bị ảnh hưởng).
const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
app.use(cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : true,
}))

// Security header cơ bản (không cài thêm dependency helmet — vài dòng thủ công là đủ cho API JSON
// thuần, không phục vụ HTML nên CSP không cần thiết ở đây, CSP thật cần đặt ở web/nginx.conf).
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  next()
})
// Log method/path/status/thời gian xử lý mỗi request — quan trắc nhẹ (không cần thêm
// dependency morgan) để có số liệu thật xác nhận endpoint nào thật sự chậm/bị gọi nhiều,
// thay vì đoán khi tối ưu hiệu năng.
app.use((req, res, next) => {
  const start = Date.now()
  res.on('finish', () => {
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`)
  })
  next()
})

app.use(express.json({ limit: '10mb' }))
app.use('/static', express.static(uploadsDir))   // phục vụ ảnh đã upload

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/v1/auth',          authRouter)
app.use('/v1/families',      familyRouter)
app.use('/v1/families',      memoryRouter)
app.use('/v1/families',      calendarRouter)
app.use('/v1/families',      eventExtrasRouter)
app.use('/v1/families',      voiceReminderRouter)
app.use('/v1/greetings',     greetingRouter)
app.use('/v1/families',      familyGreetingRouter)
app.use('/v1/health',        healthRouter)
app.use('/v1/health',        prescriptionRouter)      // quét đơn thuốc: /health/prescriptions/*
app.use('/v1/subscriptions', subscriptionRouter)
app.use('/v1/families',      familySubRouter)
app.use('/v1/families',      widgetRouter)
app.use('/v1/upload',        uploadPresignedRouter)   // POST /v1/upload/presigned
app.use('/v1/upload',        uploadRouter)            // PUT  /v1/upload/:filename
app.use('/v1/admin',         adminRouter)             // quản trị hệ thống (is_admin)
app.use('/v1/track',         trackRouter)             // ghi lượt truy cập (public)
app.use('/v1/notifications', notificationRouter)      // trung tâm thông báo trong app
app.use('/v1/families',      searchRouter)            // tìm kiếm toàn cục
app.use('/v1/families',      yearInReviewRouter)      // "Năm nhìn lại"

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }))

// ── Error handler ────────────────────────────────────────────────────────────
app.use(errorHandler)

// ── Cron 23:00 — cập nhật widget_state ──────────────────────────────────────
// Bug thật (ADR-0002): trước đây lọc thẳng cột solar_date (mốc neo gốc, không đổi sau khi tạo)
// bằng BETWEEN CURDATE()..+7 ngày. Với sự kiện lặp hàng năm (yearly/lunar_yearly), solar_date chỉ
// đúng vào NĂM TẠO sự kiện — mọi năm sau đó, widget "sắp tới" âm thầm mất hẳn sự kiện dù nó vẫn
// hiển thị đúng ở trang lịch (nơi dùng expandOccurrences). Sửa bằng cách khai triển occurrence
// thật trong 7 ngày tới cho từng sự kiện, giống mọi endpoint đọc lịch khác. Nhân tiện lọc is_private
// (trước đây không lọc — sự kiện riêng tư của 1 thành viên lộ ra widget chung cả gia đình).
interface WidgetEventRow extends RecurringEvent { title: string; event_type: string }
cron.schedule('0 23 * * *', async () => {
  logger.info('[CRON] Đang cập nhật widget state...')
  try {
    const families = await query<{ id: string }>('SELECT id FROM families')
    const today = todayISO()
    const rangeEnd = addDaysISO(today, 7)
    for (const f of families) {
      const rows = await query<WidgetEventRow>(
        `SELECT title, event_type, DATE_FORMAT(solar_date,'%Y-%m-%d') AS solar_date, lunar_month, lunar_day,
                is_leap_month, recurrence, recurrence_interval, recurrence_weekday, recurrence_week_of_month,
                DATE_FORMAT(recurrence_end_date,'%Y-%m-%d') AS recurrence_end_date
         FROM calendar_events WHERE family_id=? AND is_private=0`,
        [f.id]
      )
      const events = rows
        .map(r => {
          const occ = expandOccurrences(r, today, rangeEnd)[0]
          return occ ? { title: r.title, event_type: r.event_type, solar_date: occ } : null
        })
        .filter((e): e is { title: string; event_type: string; solar_date: string } => e !== null)
        .sort((a, b) => (a.solar_date < b.solar_date ? -1 : a.solar_date > b.solar_date ? 1 : 0))
        .slice(0, 3)
      const data = JSON.stringify({ upcoming_events: events, updated_at: new Date().toISOString() })
      await query(
        'INSERT INTO widget_state (id, family_id, data) VALUES (UUID(), ?, ?) ON DUPLICATE KEY UPDATE data=?, updated_at=NOW()',
        [f.id, data, data]
      )
    }
    logger.info('[CRON] Xong — đã cập nhật', families.length, 'gia đình')
  } catch (e) {
    logger.error('[CRON ERROR]', e)
  }
}, { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron 08:00 — soạn câu nhắc giọng nói cho hôm nay (Commad.md #8) ──────────
cron.schedule('0 8 * * *', async () => {
  logger.info('[CRON] Đang soạn nhắc giọng nói buổi sáng...')
  try {
    const families = await query<{ id: string }>('SELECT id FROM families')
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
    for (const f of families) {
      // userId='' → chỉ tính sự kiện dùng chung (không gồm sự kiện riêng tư).
      await ensureVoiceReminder(f.id, '', today, true)
    }
    logger.info('[CRON] Xong nhắc giọng nói cho', families.length, 'gia đình')
  } catch (e) {
    logger.error('[CRON VOICE ERROR]', e)
  }
}, { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron mỗi 30 phút — sinh log uống thuốc hôm nay + đánh dấu liều bỏ lỡ ────
// Sinh chủ động (không chờ ai mở app) để việc theo dõi "bỏ lỡ liều" chính xác
// kể cả khi ông bà không mở app cả ngày; log 'pending' quá giờ hẹn 2 tiếng → 'missed'.
cron.schedule('*/30 * * * *', async () => {
  try {
    await ensureLogsForAllUsers(todayISO())
    const missed = await markOverdueAsMissed(2)
    if (missed > 0) {
      logger.info('[CRON] Đã đánh dấu', missed, 'liều thuốc bỏ lỡ')
    }
  } catch (e) {
    logger.error('[CRON MEDICATION ERROR]', e)
  }
}, { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron mỗi giờ — downgrade gói hết hạn về Free ────────────────────────────
// expires_at được ghi khi checkout nhưng trước đây không có nơi nào đọc lại để hạ gói khi hết
// hạn (xem services/subscriptionExpiry.ts) — gói trả phí tồn tại vĩnh viễn dù đã hết hạn từ lâu.
cron.schedule('0 * * * *', async () => {
  try {
    const n = await downgradeExpiredSubscriptions()
    if (n > 0) logger.info('[CRON] Đã downgrade', n, 'gia đình hết hạn gói về Free')
  } catch (e) {
    logger.error('[CRON SUBSCRIPTION EXPIRY ERROR]', e)
  }
}, { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron mỗi ngày lúc 03:00 — dọn upload_tokens hết hạn ─────────────────────
// Trước đây không có cron nào dọn bảng này — mỗi lần upload ảnh tạo 2 token (thumbnail + full,
// xem photoService.ts) và KHÔNG BAO GIỜ bị xoá dù đã hết hạn (`expires_at`, mặc định ngắn),
// bảng phình to vô hạn theo thời gian dù index mới (migrations/018) đã giảm chi phí mỗi lần
// tra cứu — chỉ xoá bản ghi TOKEN (không đụng file vật lý đã upload, vì token hết hạn không có
// nghĩa ảnh chưa được lưu metadata thành công; xoá file cần đối chiếu chéo với mọi bảng có thể
// tham chiếu URL — photos/users.avatar_url/medications.photo_url/... — chưa làm ở đợt này).
cron.schedule('0 3 * * *', async () => {
  try {
    // Đếm trước rồi xoá — query()/queryOne() (config/db.ts) ép kiểu kết quả thành mảng row (đúng
    // cho SELECT), không phù hợp để đọc `affectedRows` của DELETE trực tiếp.
    const before = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM upload_tokens WHERE expires_at < NOW()')
    if (!before?.n) return
    await query('DELETE FROM upload_tokens WHERE expires_at < NOW()')
    logger.info('[CRON] Đã xoá', before.n, 'upload_tokens hết hạn')
  } catch (e) {
    logger.error('[CRON UPLOAD TOKENS CLEANUP ERROR]', e)
  }
}, { timezone: 'Asia/Ho_Chi_Minh' })

// ── Khởi động ────────────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  try {
    const conn = await pool.getConnection()
    conn.release()
    logger.info('✅ Kết nối database thành công')
  } catch (e) {
    logger.error('❌ Không kết nối được database:', (e as Error).message)
    logger.error('   → Kiểm tra Laragon đang chạy và .env đúng cấu hình')
  }
  logger.info(`🚀 Server chạy tại http://localhost:${PORT}`)
  logger.info(`   API: http://localhost:${PORT}/v1`)
  logger.info(`   Ảnh: http://localhost:${PORT}/static/<tên-file>`)

  // Cảnh báo cấu hình dễ gây lỗi "upload thất bại / ảnh không hiện" trên thiết bị khác:
  // upload_url và public_url được dựng từ PUBLIC_BASE_URL — nếu còn localhost khi chạy
  // production thì mọi thiết bị KHÁC máy chủ sẽ không PUT/tải được ảnh.
  const publicBase = process.env.PUBLIC_BASE_URL || 'http://localhost:3000'
  const looksDeployed = !/localhost|127\.0\.0\.1/.test(publicBase)
  if (process.env.NODE_ENV === 'production' && !looksDeployed) {
    logger.warn(`⚠️  PUBLIC_BASE_URL=${publicBase} — upload ảnh & hiển thị ảnh sẽ HỎNG trên thiết bị khác máy chủ.`)
    logger.warn('    → Đặt PUBLIC_BASE_URL = domain API công khai (vd https://api.taido.fun) trong .env rồi khởi động lại.')
  }
  // Cảnh báo chiều ngược lại của check trên: PUBLIC_BASE_URL trông như domain thật (không phải
  // localhost) nhưng NODE_ENV lại KHÔNG phải 'production' — dấu hiệu deploy thật nhưng quên đặt
  // NODE_ENV=production trong .env. Nguy hiểm cụ thể: otp/verify (routes/auth.ts) chỉ chặn bypass
  // OTP dev '111111' khi NODE_ENV==='production' — quên đặt biến này khiến '111111' trở thành mã
  // đăng nhập vạn năng cho MỌI số điện thoại đã từng xin OTP, trên 1 server trông như production.
  if (process.env.NODE_ENV !== 'production' && looksDeployed) {
    logger.warn(`🚨 NODE_ENV=${process.env.NODE_ENV || '(chưa đặt)'} nhưng PUBLIC_BASE_URL=${publicBase} trông như server thật (không phải localhost).`)
    logger.warn('    → Nếu đây là production, đặt NODE_ENV=production trong .env rồi khởi động lại — nếu không, mã OTP dev "111111" đang là mã đăng nhập vạn năng cho mọi số điện thoại.')
  }

  // Cảnh báo cấu hình dev-mode đang bật nhầm ở production — 2 tổ hợp này từng chạy thật trên
  // production mà không ai để ý (xem review bảo mật): SMS_PROVIDER=console khiến OTP không gửi SMS
  // thật (đăng nhập SĐT không hoạt động cho người dùng thật; mã OTP không còn bị in ra log production
  // — xem logger.debug trong routes/auth.ts — nhưng đăng nhập vẫn không dùng được cho tới khi đổi
  // sang provider thật); PAYMENT_PROVIDER=mock bị CHẶN CỨNG ở route checkout khi production
  // (subscription.ts) nên chỉ cảnh báo ở đây để dễ nhận ra nguyên nhân "sao không thanh toán được".
  if (process.env.NODE_ENV === 'production') {
    if (process.env.SMS_PROVIDER !== 'esms') {
      logger.warn(`🚨 SMS_PROVIDER=${process.env.SMS_PROVIDER || 'console'} trên production — OTP KHÔNG được gửi SMS thật.`)
      logger.warn('    → Đăng nhập bằng số điện thoại sẽ không dùng được cho người dùng thật cho tới khi đổi SMS_PROVIDER sang nhà cung cấp thật (vd esms) trong .env.')
    }
    if (process.env.PAYMENT_PROVIDER === 'mock') {
      logger.warn('🚨 PAYMENT_PROVIDER=mock trên production — thanh toán thật KHÔNG hoạt động (route /subscriptions/checkout đã tự chặn), cần nối cổng thanh toán thật trước khi tính phí người dùng.')
    }
    // CORS_ALLOWED_ORIGINS rỗng → cors({origin: true}) phản chiếu MỌI origin (xem app.use(cors(...))
    // phía trên) — mặc định hợp lý cho dev, nhưng production nên chỉ whitelist domain web thật.
    if (allowedOrigins.length === 0) {
      logger.warn('🚨 CORS_ALLOWED_ORIGINS chưa được đặt trên production — API đang chấp nhận request từ MỌI origin.')
      logger.warn('    → Đặt CORS_ALLOWED_ORIGINS=https://<domain-web-thật> (phân tách bằng dấu phẩy nếu nhiều domain) trong .env rồi khởi động lại.')
    }
  }
})
