import 'dotenv/config'
// Node ≥17 mặc định ưu tiên IPv6 khi phân giải DNS — trên máy chủ không có route IPv6
// (vd. mạng chỉ IPv4), kết nối ra smtp.gmail.com sẽ ENETUNREACH dù mạng IPv4 bình thường.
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
import familyGroupsRouter    from './routes/familyGroups'
import familyTreeRouter      from './routes/familyTree'
import familyTreeRelationsRouter from './routes/familyTreeRelations'
import familyTreeClaimsRouter from './routes/familyTreeClaims'
import familyTreeImportRouter from './routes/familyTreeImport'
import memoryPersonsRouter from './routes/memoryPersons'
import { familyRouter as pairingFamilyRouter, authRouter as pairingAuthRouter } from './routes/pairing'
import todayRouter           from './routes/today'
import homeTasksRouter       from './routes/homeTasks'
import memoryRouter, { uploadPresignedRouter } from './routes/memory'
import calendarRouter        from './routes/calendar'
import eventExtrasRouter     from './routes/eventExtras'
import voiceReminderRouter, { ensureVoiceReminder } from './routes/voiceReminder'
import { greetingRouter, familyGreetingRouter } from './routes/greeting'
import { greetingChatRouter } from './routes/greetingChat'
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
import aiSettingsRouter         from './routes/aiSettings'
import aiSuggestRouter          from './routes/aiSuggest'
import aiGreetingRouter         from './routes/aiGreeting'
import { familyDigestRouter, digestSettingsRouter } from './routes/digest'
import { runWeeklyDigest } from './services/weeklyDigest'
import { runEventReminders } from './services/eventReminders'
import { errorHandler }      from './middleware/errorHandler'
import { pool, query, queryOne } from './config/db'
import { ensureLogsForAllUsers, markOverdueAsMissedWithDetails } from './services/medicationLogs'
import { notifyMissedDoses, runInactivityAlerts } from './services/careAlerts'
import pushRouter from './routes/push'
import assistantRouter from './routes/assistant'
import { greetingCardRouter } from './routes/greetingCard'
import partnerRequestsRouter   from './routes/partnerRequests'
import { downgradeExpiredSubscriptions } from './services/subscriptionExpiry'
import { todayISO, addDaysISO } from './utils/dateUtils'
import { expandOccurrences, RecurringEvent } from './utils/recurrence'
import { logger }            from './utils/logger'
import { cleanupOldVoiceFiles } from './services/ttsService'
import { validateProductionEnv } from './config/env'

// Dừng ngay nếu cấu hình production nguy hiểm (thay vì chỉ cảnh báo sau khi listen).
validateProductionEnv()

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
//
// Admin tách domain riêng (ADMIN_ORIGIN, vd https://adminexe.goldenmemories.vn): CORS được chọn THEO
// NHÁNH ROUTE — /v1/admin/* CHỈ cho origin admin; các route còn lại CHỈ cho origin người dùng
// (origin admin bị loại khỏi danh sách dù lỡ ghi trong CORS_ALLOWED_ORIGINS). Ở dev (chưa đặt
// ADMIN_ORIGIN) admin cho phép http://localhost:5176; ở production thiếu ADMIN_ORIGIN thì từ chối
// mọi origin trình duyệt cho /v1/admin.
const ADMIN_ORIGIN = (process.env.ADMIN_ORIGIN || '').trim()
const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
const userOrigins = allowedOrigins.filter(o => o !== ADMIN_ORIGIN)
const adminOrigins = ADMIN_ORIGIN ? [ADMIN_ORIGIN] : (process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5176'])
app.use(cors((req, cb) => {
  const isAdminRoute = (req.originalUrl || '').startsWith('/v1/admin')
  if (isAdminRoute) { cb(null, { origin: adminOrigins.length > 0 ? adminOrigins : false }); return }
  cb(null, { origin: allowedOrigins.length > 0 ? userOrigins : true })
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
// Ảnh: cache 1 ngày (giảm tải cho tiến trình Node duy nhất). File giọng nhắc `voice-*` bị ghi đè
// theo (gia đình, ngày) nên chỉ cache ngắn để không phát bản cũ.
app.use('/static', express.static(uploadsDir, {
  setHeaders: (res, filePath) => {
    const isVoice = path.basename(filePath).startsWith('voice-')
    res.setHeader('Cache-Control', isVoice ? 'public, max-age=300' : 'public, max-age=86400')
  },
}))   // phục vụ ảnh đã upload

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/v1/auth',          authRouter)
app.use('/v1/auth',          pairingAuthRouter)       // POST /auth/pair/redeem — ghép ông bà bằng link/QR
app.use('/v1/families',      familyRouter)
app.use('/v1/family-groups', familyGroupsRouter)      // dòng họ (ADR-0011, mô hình gia đình 2 cấp)
app.use('/v1/family-groups', familyTreeRouter)        // cây dòng họ (ADR-0016) — cờ FAMILY_TREE_ENABLED
app.use('/v1/family-groups', familyTreeRelationsRouter) // quan hệ + dữ liệu cây (TASK-040)
app.use('/v1/family-groups', familyTreeClaimsRouter)    // liên kết người ↔ tài khoản (TASK-042)
app.use('/v1/family-groups', familyTreeImportRouter)    // nhập hàng loạt + sức khoẻ cây (TASK-045)
app.use('/v1/families',      memoryPersonsRouter)     // kỷ niệm/sự kiện ↔ người trên cây (TASK-046)
app.use('/v1/families',      pairingFamilyRouter)     // POST /:fid/elders, /:fid/elders/:uid/pairing
app.use('/v1/families',      todayRouter)             // GET /:fid/members/:uid/today — màn "Hôm nay"
app.use('/v1/families',      homeTasksRouter)         // GET /:fid/tasks/today, PUT|DELETE /:fid/tasks/:key/ack — "Nhiệm vụ hôm nay" (TASK-058)
app.use('/v1/families',      memoryRouter)
app.use('/v1/families',      calendarRouter)
app.use('/v1/families',      eventExtrasRouter)
app.use('/v1/families',      voiceReminderRouter)
app.use('/v1/greetings',     greetingRouter)
app.use('/v1/families',      familyGreetingRouter)
app.use('/v1/families',      greetingChatRouter)
app.use('/v1/health',        healthRouter)
app.use('/v1/health',        prescriptionRouter)      // quét đơn thuốc: /health/prescriptions/*
app.use('/v1/subscriptions', subscriptionRouter)
app.use('/v1/families',      familySubRouter)
app.use('/v1/families',      widgetRouter)
app.use('/v1/upload',        uploadPresignedRouter)   // POST /v1/upload/presigned
app.use('/v1/upload',        uploadRouter)            // PUT  /v1/upload/:filename
app.use('/v1/admin',         adminRouter)             // quản trị hệ thống (is_admin)
app.use('/v1/track',         trackRouter)             // ghi lượt truy cập (public)
app.use('/v1/partner-requests', partnerRequestsRouter) // yêu cầu hợp tác từ landing page
app.use('/v1/notifications', notificationRouter)      // trung tâm thông báo trong app
app.use('/v1/push',          pushRouter)              // Web Push: public-key, subscribe (ADR-0010)
app.use('/v1/assistant',     assistantRouter)         // trợ lý hỏi–đáp cho ông bà (ADR-0010 GĐ3B, không LLM)
app.use('/v1/greeting-cards', greetingCardRouter)    // thiệp lời chúc công khai — chia sẻ qua QR
app.use('/v1/families',      searchRouter)            // tìm kiếm toàn cục
app.use('/v1/families',      yearInReviewRouter)      // "Năm nhìn lại"
app.use('/v1/families',      aiSettingsRouter)        // bật/tắt AI cho gia đình (admin) — docs/project/ai-integration-plan.md
app.use('/v1/families',      aiSuggestRouter)         // gợi ý tiêu đề/mô tả từ ảnh (AI)
app.use('/v1/families',      aiGreetingRouter)        // soạn nháp lời chúc bằng AI
app.use('/v1/families',      familyDigestRouter)      // bản tin tuần cho con cháu
app.use('/v1/digest',        digestSettingsRouter)    // bật/tắt nhận bản tin tuần

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }))

// ── Error handler ────────────────────────────────────────────────────────────
app.use(errorHandler)

// Chống chạy chồng: nếu lượt cron trước (vd cron 08:00 soạn giọng nói tuần tự, có thể kéo dài hàng
// chục phút khi số gia đình tăng) chưa xong thì bỏ qua lượt mới thay vì chạy song song hai vòng.
const runningJobs = new Set<string>()
function guarded(name: string, job: () => Promise<void>): () => Promise<void> {
  return async () => {
    if (runningJobs.has(name)) {
      logger.warn('[CRON] Bỏ qua lượt', name, '— lượt trước vẫn đang chạy')
      return
    }
    runningJobs.add(name)
    try { await job() } finally { runningJobs.delete(name) }
  }
}

// ── Cron 23:00 — cập nhật widget_state ──────────────────────────────────────
// Bug thật (ADR-0002): trước đây lọc thẳng cột solar_date (mốc neo gốc, không đổi sau khi tạo)
// bằng BETWEEN CURDATE()..+7 ngày. Với sự kiện lặp hàng năm (yearly/lunar_yearly), solar_date chỉ
// đúng vào NĂM TẠO sự kiện — mọi năm sau đó, widget "sắp tới" âm thầm mất hẳn sự kiện dù nó vẫn
// hiển thị đúng ở trang lịch (nơi dùng expandOccurrences). Sửa bằng cách khai triển occurrence
// thật trong 7 ngày tới cho từng sự kiện, giống mọi endpoint đọc lịch khác. Nhân tiện lọc is_private
// (trước đây không lọc — sự kiện riêng tư của 1 thành viên lộ ra widget chung cả gia đình).
interface WidgetEventRow extends RecurringEvent { title: string; event_type: string }
cron.schedule('0 23 * * *', guarded('widget', async () => {
  logger.info('[CRON] Đang cập nhật widget state...')
  try {
    const families = await query<{ id: string }>('SELECT id FROM families')
    const today = todayISO()
    const rangeEnd = addDaysISO(today, 7)
    const nowIso = new Date().toISOString()
    // Xử lý theo lô 200 gia đình — tránh load toàn bộ calendar_events vào RAM một lúc.
    // Mỗi lô dùng IN(...) nên không có N+1, nhưng vẫn giới hạn bộ nhớ mỗi lần.
    const FAMILY_BATCH = 200
    for (let fi = 0; fi < families.length; fi += FAMILY_BATCH) {
      const batch = families.slice(fi, fi + FAMILY_BATCH)
      const ids = batch.map(f => f.id)
      const rows = await query<WidgetEventRow & { family_id: string }>(
        `SELECT family_id, title, event_type, DATE_FORMAT(solar_date,'%Y-%m-%d') AS solar_date, lunar_month, lunar_day,
                is_leap_month, recurrence, recurrence_interval, recurrence_weekday, recurrence_week_of_month,
                DATE_FORMAT(recurrence_end_date,'%Y-%m-%d') AS recurrence_end_date
         FROM calendar_events WHERE is_private=0 AND family_id IN (${ids.map(() => '?').join(',')})`,
        ids
      )
      const byFamily = new Map<string, (WidgetEventRow & { family_id: string })[]>()
      for (const r of rows) {
        const list = byFamily.get(r.family_id)
        if (list) list.push(r); else byFamily.set(r.family_id, [r])
      }
      const upserts: string[][] = batch.map(f => {
        const events = (byFamily.get(f.id) ?? [])
          .map(r => {
            const occ = expandOccurrences(r, today, rangeEnd)[0]
            return occ ? { title: r.title, event_type: r.event_type, solar_date: occ } : null
          })
          .filter((e): e is { title: string; event_type: string; solar_date: string } => e !== null)
          .sort((a, b) => (a.solar_date < b.solar_date ? -1 : a.solar_date > b.solar_date ? 1 : 0))
          .slice(0, 3)
        return [f.id, JSON.stringify({ upcoming_events: events, updated_at: nowIso })]
      })
      await query(
        `INSERT INTO widget_state (id, family_id, data) VALUES ${upserts.map(() => '(UUID(),?,?)').join(',')}
         ON DUPLICATE KEY UPDATE data=VALUES(data), updated_at=NOW()`,
        upserts.flat()
      )
    }
    logger.info('[CRON] Xong — đã cập nhật', families.length, 'gia đình')
  } catch (e) {
    logger.error('[CRON ERROR]', e)
  }
}), { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron 08:00 — soạn câu nhắc giọng nói cho hôm nay (Commad.md #8) ──────────
cron.schedule('0 8 * * *', guarded('voice', async () => {
  logger.info('[CRON] Đang soạn nhắc giọng nói buổi sáng...')
  try {
    // Chỉ gia đình có thành viên hoạt động trong VOICE_CRON_ACTIVE_DAYS ngày gần đây — TTS chạy
    // tuần tự trên 1 tiến trình nên tổng hợp cho MỌI gia đình (kể cả bỏ app từ lâu) làm hàng đợi
    // dồn hàng giờ khi số gia đình tăng. Gia đình không thuộc nhóm này vẫn được soạn theo yêu cầu
    // (GET .../voice-reminder/today) ngay khi họ mở lại app.
    const activeDays = parseInt(process.env.VOICE_CRON_ACTIVE_DAYS || '14')
    const families = await query<{ id: string }>(
      `SELECT DISTINCT fm.family_id AS id
       FROM family_members fm JOIN users u ON u.id = fm.user_id
       WHERE u.last_active_at >= NOW() - INTERVAL ? DAY`,
      [activeDays]
    )
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
    for (const f of families) {
      // userId='' → chỉ tính sự kiện dùng chung (không gồm sự kiện riêng tư).
      await ensureVoiceReminder(f.id, '', today, true)
    }
    logger.info('[CRON] Xong nhắc giọng nói cho', families.length, 'gia đình')
  } catch (e) {
    logger.error('[CRON VOICE ERROR]', e)
  }
}), { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron mỗi 30 phút — sinh log uống thuốc hôm nay + đánh dấu liều bỏ lỡ ────
// Sinh chủ động (không chờ ai mở app) để việc theo dõi "bỏ lỡ liều" chính xác
// kể cả khi ông bà không mở app cả ngày; log 'pending' quá giờ hẹn 2 tiếng → 'missed'.
cron.schedule('*/30 * * * *', guarded('medication', async () => {
  try {
    await ensureLogsForAllUsers(todayISO())
    const missed = await markOverdueAsMissedWithDetails(2)
    if (missed.length > 0) {
      logger.info('[CRON] Đã đánh dấu', missed.length, 'liều thuốc bỏ lỡ')
      // Báo con cháu đúng lúc liều chuyển sang 'missed' (ADR-0010) — chỉ tới người chăm sóc, chỉ khi ông bà còn chia sẻ
      const today = todayISO()
      const sent = await notifyMissedDoses(missed, today, addDaysISO(today, -1))
      if (sent > 0) logger.info('[CRON] Đã báo con cháu về', sent, 'người bỏ lỡ liều')
    }
  } catch (e) {
    logger.error('[CRON MEDICATION ERROR]', e)
  }
}), { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron mỗi giờ (phút 20) — nhắc con cháu khi ông bà lâu chưa mở ứng dụng (ADR-0010) ──────────
// Ngưỡng INACTIVITY_ALERT_HOURS (mặc định 36; 0 = tắt). Không báo ban đêm (giờ VN 22:00–07:00) — vô ích và gây giật mình.
cron.schedule('20 * * * *', guarded('inactivity', async () => {
  try {
    const hourVN = new Date(Date.now() + 7 * 3600_000).getUTCHours()
    if (hourVN < 7 || hourVN >= 22) return
    const n = await runInactivityAlerts(Number(process.env.INACTIVITY_ALERT_HOURS ?? 36))
    if (n > 0) logger.info('[CRON] Đã nhắc con cháu về', n, 'ông bà lâu chưa mở ứng dụng')
  } catch (e) {
    logger.error('[CRON INACTIVITY ERROR]', e)
  }
}), { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron 03:45 hằng ngày — xoá nhật ký câu hỏi trợ lý quá 90 ngày (riêng tư: không giữ lâu hơn cần thiết) ──
cron.schedule('45 3 * * *', async () => {
  try {
    await query('DELETE FROM assistant_queries WHERE created_at < DATE_SUB(NOW(), INTERVAL 90 DAY)')
  } catch (e) {
    logger.error('[CRON ASSISTANT CLEANUP ERROR]', e)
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

// ── Cron Chủ Nhật 19:00 (giờ VN) — bản tin tuần cho con cháu ───────────────────
// Số liệu do code tính; AI (nếu bật) chỉ diễn đạt, luôn có bản mẫu. Idempotent theo (gia đình, tuần) nên chạy lại không nhân đôi.
// Tắt khẩn cấp: WEEKLY_DIGEST_DISABLED=1. Xem services/weeklyDigest.ts.
cron.schedule('0 19 * * 0', guarded('digest', async () => {
  try {
    const r = await runWeeklyDigest(todayISO())
    logger.info('[CRON DIGEST] gia đình:', r.families, '— tạo mới:', r.created, '— thông báo:', r.notified)
  } catch (e) {
    logger.error('[CRON DIGEST ERROR]', e)
  }
}), { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron 08:05 hằng ngày (giờ VN) — nhắc "sắp đến ngày đặc biệt" theo ô "Nhắc trước" của sự kiện ──────────
// Mỗi (sự kiện, ngày xảy ra, người nhận) chỉ một lần (event_reminder_log). Tắt khẩn cấp: EVENT_REMINDERS_DISABLED=1.
// Xem services/eventReminders.ts.
cron.schedule('5 8 * * *', guarded('eventReminders', async () => {
  if (process.env.EVENT_REMINDERS_DISABLED === '1') return
  try {
    const n = await runEventReminders(todayISO())
    if (n > 0) logger.info('[CRON] Đã nhắc', n, 'thông báo sắp đến ngày đặc biệt')
  } catch (e) {
    logger.error('[CRON EVENT REMINDER ERROR]', e)
  }
}), { timezone: 'Asia/Ho_Chi_Minh' })

// ── Cron mỗi ngày lúc 03:20 — dọn sổ chi phí AI cũ (> 90 ngày; chỉ lưu đếm/chi phí, không nội dung) ──
cron.schedule('20 3 * * *', async () => {
  try {
    await query('DELETE FROM ai_usage WHERE created_at < (NOW() - INTERVAL 90 DAY)')
  } catch (e) {
    logger.error('[CRON AI USAGE CLEANUP ERROR]', e)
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

// ── Cron mỗi ngày lúc 03:30 — dọn file giọng nhắc theo ngày đã cũ ───────────
// File `voice-<gia đình>-<ngày>.wav` (~1MB/gia đình/ngày) không bao giờ được đọc lại sau ngày đó
// nhưng trước đây không bị xoá → đầy ổ đĩa. Giữ VOICE_KEEP_DAYS ngày (mặc định 2).
cron.schedule('30 3 * * *', async () => {
  try {
    const n = await cleanupOldVoiceFiles(uploadsDir, parseInt(process.env.VOICE_KEEP_DAYS || '2'))
    if (n > 0) logger.info('[CRON] Đã xoá', n, 'file giọng nhắc cũ')
  } catch (e) {
    logger.error('[CRON VOICE CLEANUP ERROR]', e)
  }
}, { timezone: 'Asia/Ho_Chi_Minh' })

// ── Khởi động ────────────────────────────────────────────────────────────────
const server = app.listen(PORT, async () => {
  try {
    const conn = await pool.getConnection()
    conn.release()
    logger.info('✅ Kết nối database thành công')
    // AI chép lời đã bị gỡ: dọn các trạng thái 'pending'/'failed' còn sót (giao diện không còn hiển thị/thử lại chúng).
    await pool.query("UPDATE memory_audio SET transcript_status='none', transcript_error=NULL WHERE transcript_status IN ('pending','failed')")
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
    logger.warn('    → Đặt PUBLIC_BASE_URL = domain API công khai (vd https://api.goldenmemories.vn) trong .env rồi khởi động lại.')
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
    if (process.env.PAYMENT_PROVIDER === 'mock') {
      logger.warn('🚨 PAYMENT_PROVIDER=mock trên production — thanh toán thật KHÔNG hoạt động (route /subscriptions/checkout đã tự chặn), cần nối cổng thanh toán thật trước khi tính phí người dùng.')
    }
    if (process.env.PAYMENT_PROVIDER === 'payos') {
      if (!process.env.PAYOS_CLIENT_ID || !process.env.PAYOS_API_KEY || !process.env.PAYOS_CHECKSUM_KEY) {
        logger.warn('🚨 PAYMENT_PROVIDER=payos nhưng thiếu PAYOS_CLIENT_ID/PAYOS_API_KEY/PAYOS_CHECKSUM_KEY — checkout PayOS sẽ lỗi.')
      }
    }
    // CORS_ALLOWED_ORIGINS rỗng → cors({origin: true}) phản chiếu MỌI origin (xem app.use(cors(...))
    // phía trên) — mặc định hợp lý cho dev, nhưng production nên chỉ whitelist domain web thật.
    if (allowedOrigins.length === 0) {
      logger.warn('🚨 CORS_ALLOWED_ORIGINS chưa được đặt trên production — API đang chấp nhận request từ MỌI origin.')
      logger.warn('    → Đặt CORS_ALLOWED_ORIGINS=https://<domain-web-thật> (phân tách bằng dấu phẩy nếu nhiều domain) trong .env rồi khởi động lại.')
    }
  }
})

// ── Tắt êm khi nhận SIGTERM/SIGINT (docker stop, pm2 restart) ────────────────
// Ngừng nhận request mới, chờ request đang xử lý xong rồi đóng pool MySQL — tránh cắt ngang
// upload/ghi DB giữa chừng mỗi lần deploy. Quá 10s thì thoát cứng.
function shutdown(signal: string): void {
  logger.info(`[SHUTDOWN] Nhận ${signal} — đang tắt êm...`)
  const force = setTimeout(() => process.exit(1), 10_000)
  force.unref()
  server.close(() => {
    pool.end().catch(() => {}).finally(() => process.exit(0))
  })
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
