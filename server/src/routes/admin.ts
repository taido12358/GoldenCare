import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { invalidateLockCache } from '../middleware/auth'
import { requireAdminToken, requireAdminWriteAccess } from '../middleware/adminAuth'
import { rateLimit } from '../middleware/rateLimit'
import { signAdminToken, authenticateAdmin, getAdminConfig, revokeAdminJti } from '../config/adminAuth'
import { checkLoginAllowed, recordLoginFailure, recordLoginSuccess } from '../services/adminLoginGuard'
import { auditAdmin } from '../services/adminAudit'
import { todayISO, addDaysISO, vnMidnightUTC } from '../utils/dateUtils'

// ── Quản trị hệ thống — TÁCH RIÊNG khỏi người dùng thường ─────────────────────
// Chỉ có ĐÚNG 1 tài khoản admin cố định (env ADMIN_LOGIN_EMAIL / ADMIN_PASSWORD_HASH), đăng nhập bằng
// POST /auth/login và nhận token riêng (aud="admin", ADMIN_JWT_SECRET). Mọi route còn lại bắt buộc
// requireAdminToken. Không còn cơ chế is_admin/can_view_reports/ADMIN_EMAILS và không thể cấp quyền
// admin cho ai qua API. CORS của /v1/admin chỉ cho origin admin (xem index.ts).
const router = Router()

// POST /v1/admin/auth/login — đăng nhập admin (email + mật khẩu). Thông báo lỗi chung, không lộ email
// đúng hay sai; chống dò mật khẩu: theo IP + toàn cục (services/adminLoginGuard.ts) và ghi audit log.
const loginBurstLimiter = rateLimit({ windowMs: 60_000, max: 10, message: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.' })
router.post('/auth/login', loginBurstLimiter, async (req: Request, res: Response): Promise<void> => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown'
  if (!getAdminConfig()) {
    res.status(503).json({ success: false, error: 'Chức năng quản trị chưa được cấu hình' }); return
  }
  const gate = checkLoginAllowed(ip)
  if (!gate.allowed) {
    auditAdmin('login_blocked', ip)
    res.set('Retry-After', String(gate.retryAfterSec))
    res.status(429).json({ success: false, error: 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ' + Math.ceil(gate.retryAfterSec / 60) + ' phút.' })
    return
  }
  const { email, password } = (req.body ?? {}) as { email?: unknown; password?: unknown }
  const valid = typeof email === 'string' && typeof password === 'string' &&
    email.length > 0 && email.length <= 254 && password.length > 0 && password.length <= 200
  const account = valid ? await authenticateAdmin(email as string, password as string) : null
  if (!account) {
    recordLoginFailure(ip)
    auditAdmin('login_failed', ip)
    res.status(401).json({ success: false, error: 'Email hoặc mật khẩu không đúng' })
    return
  }
  recordLoginSuccess(ip)
  auditAdmin('login_ok', ip, account.role === 'viewer' ? 'viewer' : undefined)
  const signed = signAdminToken(account.email)!
  res.json({ success: true, data: { access_token: signed.token, expires_in: signed.expiresInSec, admin: { email: account.email, role: account.role } } })
})

// Từ đây trở xuống: BẮT BUỘC token admin.
router.use(requireAdminToken)
// Tài khoản CHỈ XEM (ADMIN_VIEWER_*) bị chặn mọi thao tác ghi (vd khoá/mở khoá người dùng) — mặc định từ chối theo phương thức HTTP.
router.use(requireAdminWriteAccess)

// GET /v1/admin/auth/me — xác nhận phiên admin còn hiệu lực (web admin dùng khi tải trang).
router.get('/auth/me', (req: Request, res: Response): void => {
  res.json({ success: true, data: { admin: { email: req.admin!.email, role: req.admin!.role } } })
})

// POST /v1/admin/auth/logout — revoke token hiện tại ngay lập tức (không cần đợi hết TTL).
router.post('/auth/logout', (req: Request, res: Response): void => {
  const jti = req.adminJti
  if (jti) revokeAdminJti(jti)
  auditAdmin('logout', req.ip || 'unknown')
  res.json({ success: true, data: { message: 'Đã đăng xuất' } })
})

// Dữ liệu DEMO (scripts/seedDemoWeek.ts) có id bắt đầu `dd000000-` — luôn tách khỏi số liệu người dùng thật.
const DEMO_ID_LIKE = 'dd000000-%'
const NOT_DEMO_SQL = `id NOT LIKE '${DEMO_ID_LIKE}'`
const VISIT_REAL_SQL = `(user_id IS NULL OR user_id NOT LIKE '${DEMO_ID_LIKE}')`
// Tổng quan/biểu đồ mặc định TÍNH TOÀN BỘ tài khoản (người dùng thật + demo) và trả kèm số demo/thật để hiện rõ phần
// nào là demo; `?demo=exclude` (API) chỉ tính người dùng thật.
const demoFilter = (req: Request) => {
  const exclude = String(req.query.demo ?? '') === 'exclude'
  return { exclude, notDemo: exclude ? NOT_DEMO_SQL : '1=1', visitReal: exclude ? VISIT_REAL_SQL : '1=1' }
}

interface CountRow { n: number }
const count = async (sql: string, params: unknown[] = []): Promise<number> =>
  (await queryOne<CountRow>(sql, params))?.n ?? 0

// GET /v1/admin/overview — số liệu tổng quan toàn hệ thống
router.get('/overview', async (req: Request, res: Response): Promise<void> => {
  const { exclude, notDemo, visitReal } = demoFilter(req)
  const [
    totalUsers, newUsers7d, activeUsers7d, lockedUsers,
    totalFamilies, totalMemories, totalPhotos, totalAudio, totalGreetings, totalEvents,
    totalHealthRecords, totalBmiRecords, totalMedications, totalMedicationLogs,
    webVisitsToday, webVisits7d, webUsers7d, appUsers7d,
  ] = await Promise.all([
    // Mặc định tính cả người dùng thật lẫn demo (id demo bắt đầu `dd000000-`, xem scripts/demoWeekPlan.ts); số thật/demo
    // được trả riêng ở `demo` để giao diện ghi rõ.
    count(`SELECT COUNT(*) n FROM users WHERE ${notDemo}`),
    count(`SELECT COUNT(*) n FROM users WHERE ${notDemo} AND created_at >= NOW() - INTERVAL 7 DAY`),
    count(`SELECT COUNT(*) n FROM users WHERE ${notDemo} AND last_active_at >= NOW() - INTERVAL 7 DAY`),
    count(`SELECT COUNT(*) n FROM users WHERE ${notDemo} AND is_locked=1`),
    count(`SELECT COUNT(*) n FROM families WHERE ${notDemo}`),
    count(`SELECT COUNT(*) n FROM memories WHERE ${notDemo}`),
    count(`SELECT COUNT(*) n FROM photos WHERE ${notDemo}`),
    count('SELECT COUNT(*) n FROM memory_audio'),
    count('SELECT COUNT(*) n FROM greetings'),
    count(`SELECT COUNT(*) n FROM calendar_events WHERE ${notDemo}`),
    count('SELECT COUNT(*) n FROM health_records'),
    count('SELECT COUNT(*) n FROM bmi_records'),
    count('SELECT COUNT(*) n FROM medications'),
    count('SELECT COUNT(*) n FROM medication_logs'),
    // "Lượt vào web" chỉ đếm kind='visit' (mỗi phiên mở web 1 dòng) — kind='activity' là gọi API.
    // Bug thật: trước đây dùng CURDATE() — MySQL (Docker, không set TZ) tính theo giờ UTC của server
    // DB, không phải giờ VN, nên từ 00:00–07:00 giờ VN mỗi ngày "hôm nay" bị lệch về hôm qua. Dùng
    // mốc 00:00 giờ VN quy đổi UTC (vnMidnightUTC) để khớp với cách "hôm nay" được tính ở mọi nơi
    // khác trong app (todayISO()).
    count(`SELECT COUNT(*) n FROM visit_logs WHERE platform='web' AND kind='visit' AND ${visitReal} AND created_at >= ?`, [vnMidnightUTC(todayISO())]),
    count(`SELECT COUNT(*) n FROM visit_logs WHERE platform='web' AND kind='visit' AND ${visitReal} AND created_at >= NOW() - INTERVAL 7 DAY`),
    count(`SELECT COUNT(DISTINCT user_id) n FROM visit_logs WHERE platform='web' AND user_id IS NOT NULL AND ${visitReal} AND created_at >= NOW() - INTERVAL 7 DAY`),
    count(`SELECT COUNT(DISTINCT user_id) n FROM visit_logs WHERE platform='app' AND user_id IS NOT NULL AND ${visitReal} AND created_at >= NOW() - INTERVAL 7 DAY`),
  ])

  const storage = await queryOne<{ total: number | null }>(`SELECT SUM(storage_used_bytes) AS total FROM subscriptions WHERE ${notDemo}`)
  const plans = await query<{ plan: string; n: number }>(`SELECT plan, COUNT(*) n FROM subscriptions WHERE ${notDemo} GROUP BY plan`)
  const demoUsers = await count(`SELECT COUNT(*) n FROM users WHERE id LIKE '${DEMO_ID_LIKE}'`)
  const realUsers = await count(`SELECT COUNT(*) n FROM users WHERE ${NOT_DEMO_SQL}`)

  // Thống kê lưu lượng 18 ngày: tổng lượt visit, tỷ lệ chưa xác thực, tỷ lệ thoát.
  // "Thoát" = phiên (user × ngày) chỉ có visit, không có activity — dấu hiệu người dùng xác thực vào
  // rồi thoát ngay không tương tác. Anon không tính vào bounce (không có user_id để liên kết phiên).
  const visitRaw = await queryOne<{ total: number; anon: number }>(`
    SELECT COUNT(*) total, SUM(user_id IS NULL) anon
    FROM visit_logs
    WHERE platform='web' AND kind='visit' AND ${visitReal}
      AND created_at >= NOW() - INTERVAL 18 DAY
  `)
  const bounceRaw = await queryOne<{ total: number; bounced: number }>(`
    WITH sa AS (
      SELECT user_id,
        DATE(CONVERT_TZ(created_at, '+00:00', '+07:00')) vd,
        SUM(kind = 'activity') acts
      FROM visit_logs
      WHERE user_id IS NOT NULL AND platform = 'web' AND ${visitReal}
        AND created_at >= NOW() - INTERVAL 18 DAY
      GROUP BY user_id, DATE(CONVERT_TZ(created_at, '+00:00', '+07:00'))
    )
    SELECT COUNT(*) total, SUM(acts = 0) bounced FROM sa
  `)
  const visits18dTotal = visitRaw?.total ?? 0
  const visits18dAnon  = visitRaw?.anon  ?? 0
  const anon_pct       = visits18dTotal > 0 ? Math.round((visits18dAnon / visits18dTotal) * 1000) / 10 : 0
  const bounceTotal    = bounceRaw?.total   ?? 0
  const bounceBounced  = bounceRaw?.bounced ?? 0
  const bounce_rate    = bounceTotal > 0 ? Math.round((bounceBounced / bounceTotal) * 1000) / 10 : 0

  res.json({
    success: true,
    data: {
      users:    { total: totalUsers, new_7d: newUsers7d, active_7d: activeUsers7d, locked: lockedUsers },
      families: { total: totalFamilies },
      content:  { memories: totalMemories, photos: totalPhotos, audio: totalAudio, greetings: totalGreetings, events: totalEvents, storage_bytes: Number(storage?.total ?? 0) },
      health:   { records: totalHealthRecords, bmi: totalBmiRecords, medications: totalMedications, medication_logs: totalMedicationLogs },
      visits:   { web_today: webVisitsToday, web_7d: webVisits7d, web_users_7d: webUsers7d, app_users_7d: appUsers7d,
                  total_18d: visits18dTotal, anon_pct, bounce_rate },
      plans,
      // included=false khi gọi ?demo=exclude. real_users/demo_users luôn là số thật của DB, để UI hiện rõ phần demo.
      demo:     { users: demoUsers, real_users: realUsers, included: !exclude },
    },
  })
})

// GET /v1/admin/timeseries?days=14 — số liệu theo ngày cho biểu đồ (7–60 ngày)
router.get('/timeseries', async (req: Request, res: Response): Promise<void> => {
  const { notDemo, visitReal } = demoFilter(req)
  const days = Math.min(60, Math.max(7, parseInt(String(req.query.days)) || 14))
  // Bug thật: trước đây gom nhóm theo ngày bằng CURDATE()/DATE_FORMAT(created_at,...) — chạy theo
  // giờ UTC của server MySQL (Docker, không set TZ), không phải giờ VN, nên các cột biểu đồ bị lệch
  // 1 ngày trong khoảng 00:00–07:00 giờ VN. Quy đổi created_at (UTC) sang giờ VN bằng CONVERT_TZ
  // trước khi gom nhóm, và tính mốc "từ ngày nào" ở JS theo giờ VN (todayISO()/addDaysISO()) rồi
  // truyền vào SQL thay vì để MySQL tự tính CURDATE().
  const fromUTC = vnMidnightUTC(addDaysISO(todayISO(), -(days - 1)))

  const [newUsers, visits, activeUsers] = await Promise.all([
    query<{ d: string; n: number }>(
      `SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+07:00'),'%Y-%m-%d') d, COUNT(*) n FROM users
       WHERE ${notDemo} AND created_at >= ? GROUP BY d`, [fromUTC]),
    query<{ d: string; platform: string; n: number }>(
      `SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+07:00'),'%Y-%m-%d') d, platform, COUNT(*) n FROM visit_logs
       WHERE kind='visit' AND ${visitReal} AND created_at >= ? GROUP BY d, platform`, [fromUTC]),
    query<{ d: string; n: number }>(
      `SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+07:00'),'%Y-%m-%d') d, COUNT(DISTINCT user_id) n FROM visit_logs
       WHERE user_id IS NOT NULL AND ${visitReal} AND created_at >= ? GROUP BY d`, [fromUTC]),
  ])

  // Điền đủ mọi ngày (kể cả ngày 0) để biểu đồ không bị thiếu cột — theo lịch VN, khớp với cách
  // group ở trên.
  const byDate = new Map<string, { date: string; new_users: number; web_visits: number; app_visits: number; active_users: number }>()
  for (let i = days - 1; i >= 0; i--) {
    const key = addDaysISO(todayISO(), -i)
    byDate.set(key, { date: key, new_users: 0, web_visits: 0, app_visits: 0, active_users: 0 })
  }
  for (const r of newUsers)   { const row = byDate.get(r.d); if (row) row.new_users = Number(r.n) }
  for (const r of visits)     { const row = byDate.get(r.d); if (row) { if (r.platform === 'web') row.web_visits = Number(r.n); else row.app_visits = Number(r.n) } }
  for (const r of activeUsers){ const row = byDate.get(r.d); if (row) row.active_users = Number(r.n) }

  res.json({ success: true, data: { days, series: [...byDate.values()] } })
})

// GET /v1/admin/users?search=&limit=&offset= — danh sách người dùng
router.get('/users', async (req: Request, res: Response): Promise<void> => {
  const search = String(req.query.search ?? '').trim()
  // Mặc định 7 người / trang (UI cho chọn 7–100); API vẫn chặn trần 100.
  const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit))  || 7))
  // offset cực lớn nội suy vào SQL LIMIT/OFFSET dạng số khoa học gây crash 500 — xem chú thích chi
  // tiết ở memory.ts GET /:fid/memories (cùng lỗi, cùng cách sửa).
  const offset = Math.min(100_000_000, Math.max(0, parseInt(String(req.query.offset)) || 0))

  // Bộ lọc (đều tuỳ chọn, giá trị lạ bị bỏ qua): kind = real|demo, role, locked = 0|1, plan, active = 7d (hoạt động 7 ngày).
  const kind   = String(req.query.kind ?? '')
  const role   = String(req.query.role ?? '')
  const locked = String(req.query.locked ?? '')
  const plan   = String(req.query.plan ?? '')
  const active = String(req.query.active ?? '')
  // Sắp xếp: chỉ nhận cột trong danh sách trắng (không nội suy giá trị người dùng vào SQL).
  const SORTS: Record<string, string> = {
    created_at: 'u.created_at', last_active: 'u.last_active_at', name: 'u.name', family_count: 'family_count', role: 'u.role',
  }
  const sortCol = SORTS[String(req.query.sort ?? '')] ?? SORTS.created_at
  const dir     = String(req.query.order ?? '').toLowerCase() === 'asc' ? 'ASC' : 'DESC'

  // '%'/'_' là ký tự đại diện SQL LIKE — escape để tìm kiếm literal (không phải lỗ hổng injection,
  // đã dùng bind param, chỉ tránh "%"/"_" bị hiểu nhầm thành wildcard). Xem search.ts escapeLike().
  const escapedSearch = search.replace(/[\\%_]/g, c => `\\${c}`)
  const conds: string[] = []
  const params: unknown[] = []
  if (search) {
    conds.push('(u.name LIKE ? OR u.phone LIKE ? OR u.email LIKE ?)')
    params.push(...Array(3).fill(`%${escapedSearch}%`))
  }
  if (kind === 'demo') conds.push(`u.id LIKE '${DEMO_ID_LIKE}'`)
  else if (kind === 'real') conds.push(`u.id NOT LIKE '${DEMO_ID_LIKE}'`)
  if (['grandchild', 'parent', 'elder'].includes(role)) { conds.push('u.role = ?'); params.push(role) }
  if (locked === '1' || locked === '0') { conds.push('u.is_locked = ?'); params.push(Number(locked)) }
  if (['free', 'basic', 'premium', 'family_plus'].includes(plan)) {
    conds.push('EXISTS (SELECT 1 FROM family_members fmp JOIN subscriptions sp ON sp.family_id = fmp.family_id WHERE fmp.user_id = u.id AND sp.plan = ?)')
    params.push(plan)
  }
  if (active === '7d') conds.push('u.last_active_at >= NOW() - INTERVAL 7 DAY')
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : ''

  const users = await query(
    `SELECT u.id, u.name, u.phone, u.email, u.role, u.avatar_url, u.is_locked,
            (u.id LIKE '${DEMO_ID_LIKE}') AS is_demo,
            DATE_FORMAT(u.created_at,'%Y-%m-%d') AS created_at,
            DATE_FORMAT(u.last_active_at,'%Y-%m-%d %H:%i') AS last_active_at,
            (SELECT COUNT(*) FROM family_members fm WHERE fm.user_id=u.id) AS family_count
     FROM users u ${where}
     ORDER BY ${sortCol} ${dir}, u.id DESC
     LIMIT ${limit} OFFSET ${offset}`, params)
  const total = await count(`SELECT COUNT(*) n FROM users u ${where}`, params)
  const demoTotal = await count(`SELECT COUNT(*) n FROM users WHERE id LIKE '${DEMO_ID_LIKE}'`)

  res.json({ success: true, data: { users, total, demo_total: demoTotal } })
})

// PATCH /v1/admin/users/:id — khoá/mở khoá tài khoản người dùng. Việc CẤP/THU QUYỀN ADMIN đã bị gỡ
// hoàn toàn: admin là tài khoản cố định ngoài bảng users nên không có gì để cấp.
router.patch('/users/:id', async (req: Request, res: Response): Promise<void> => {
  const { is_locked } = (req.body ?? {}) as { is_locked?: unknown }
  const targetId = req.params.id
  if (typeof is_locked !== 'boolean') {
    res.status(400).json({ success: false, error: 'Chỉ hỗ trợ khoá/mở khoá: cần trường is_locked (true/false)' }); return
  }
  const target = await queryOne<{ id: string }>('SELECT id FROM users WHERE id=?', [targetId])
  if (!target) { res.status(404).json({ success: false, error: 'Không tìm thấy người dùng' }); return }

  await query('UPDATE users SET is_locked=? WHERE id=?', [is_locked ? 1 : 0, targetId])
  // Khóa thì thu hồi luôn refresh token — hết hạn access token là văng ra hẳn
  if (is_locked) await query('DELETE FROM refresh_tokens WHERE user_id=?', [targetId])
  // Xoá cache is_locked của requireAuth ngay — khoá/mở khoá có hiệu lực NGAY cho access token đang
  // dùng, thay vì chờ tối đa 30s (LOCK_CHECK_INTERVAL_MS) mới tra lại DB.
  invalidateLockCache(targetId)
  auditAdmin(is_locked ? 'user_lock' : 'user_unlock', req.ip || 'unknown', targetId)

  const user = await queryOne(
    'SELECT id, name, phone, email, role, avatar_url, is_locked FROM users WHERE id=?', [targetId])
  res.json({ success: true, data: { user } })
})

// GET /v1/admin/users/:id — chi tiết hoạt động một người dùng: thông tin cơ bản, số liệu nội dung,
// lịch sử truy cập 30 ngày gần nhất, danh sách gia đình tham gia.
router.get('/users/:id', async (req: Request, res: Response): Promise<void> => {
  const targetId = req.params.id
  const user = await queryOne<{
    id: string; name: string | null; phone: string | null; email: string | null
    role: string | null; avatar_url: string | null; is_locked: number
    created_at: string; last_active_at: string | null; font_size: string | null
  }>(
    `SELECT id, name, phone, email, role, avatar_url, is_locked, font_size,
            DATE_FORMAT(created_at,'%Y-%m-%d %H:%i') AS created_at,
            DATE_FORMAT(last_active_at,'%Y-%m-%d %H:%i') AS last_active_at
     FROM users WHERE id=?`, [targetId])
  if (!user) { res.status(404).json({ success: false, error: 'Không tìm thấy người dùng' }); return }

  const [counts, families, recentVisits] = await Promise.all([
    // Số liệu nội dung người dùng này đã tạo
    queryOne<{
      memories: number; photos: number; greetings: number; events: number
      health_records: number; bmi_records: number
    }>(
      `SELECT
        (SELECT COUNT(*) FROM memories WHERE created_by=?) AS memories,
        (SELECT COUNT(*) FROM photos WHERE uploaded_by=?) AS photos,
        (SELECT COUNT(*) FROM greetings WHERE sender_id=?) AS greetings,
        (SELECT COUNT(*) FROM calendar_events WHERE created_by=?) AS events,
        (SELECT COUNT(*) FROM health_records WHERE user_id=?) AS health_records,
        (SELECT COUNT(*) FROM bmi_records WHERE user_id=?) AS bmi_records`,
      Array(6).fill(targetId)),
    // Gia đình tham gia (tối đa 10)
    query<{ id: string; name: string; role: string; plan: string | null; joined_at: string }>(
      `SELECT f.id, f.name,
              fm.role,
              (SELECT s.plan FROM subscriptions s WHERE s.family_id=f.id ORDER BY s.created_at DESC LIMIT 1) AS plan,
              DATE_FORMAT(fm.joined_at,'%Y-%m-%d') AS joined_at
       FROM family_members fm JOIN families f ON f.id=fm.family_id
       WHERE fm.user_id=? ORDER BY fm.joined_at DESC LIMIT 10`, [targetId]),
    // Lịch sử truy cập 30 ngày (tối đa 100 dòng, mới nhất trước)
    query<{ platform: string; kind: string; path: string | null; at: string }>(
      `SELECT platform, kind, path, DATE_FORMAT(created_at,'%Y-%m-%d %H:%i') AS at
       FROM visit_logs WHERE user_id=? AND created_at >= NOW() - INTERVAL 30 DAY
       ORDER BY created_at DESC LIMIT 100`, [targetId]),
  ])

  res.json({ success: true, data: { user, counts: counts ?? {}, families, recent_visits: recentVisits } })
})

// GET /v1/admin/greeting-cards — thống kê thiệp lời chúc (guiyeuthuong.goldenmemories.vn)
router.get('/greeting-cards', async (req: Request, res: Response): Promise<void> => {
  const fromISO14d = vnMidnightUTC(addDaysISO(todayISO(), -13))

  const [total, today, last7d, last30d, viewsRow, cardsViewed, anonCards, loggedInCards,
         templateBreakdown, occasionBreakdown, topSenders, rawSeries] = await Promise.all([
    count('SELECT COUNT(*) n FROM greeting_cards'),
    count('SELECT COUNT(*) n FROM greeting_cards WHERE created_at >= ?', [vnMidnightUTC(todayISO())]),
    count('SELECT COUNT(*) n FROM greeting_cards WHERE created_at >= NOW() - INTERVAL 7 DAY'),
    count('SELECT COUNT(*) n FROM greeting_cards WHERE created_at >= NOW() - INTERVAL 30 DAY'),
    queryOne<{ total: number | null }>('SELECT SUM(view_count) total FROM greeting_cards'),
    count('SELECT COUNT(*) n FROM greeting_cards WHERE view_count > 0'),
    count('SELECT COUNT(*) n FROM greeting_cards WHERE sender_id IS NULL'),
    count('SELECT COUNT(*) n FROM greeting_cards WHERE sender_id IS NOT NULL'),
    query<{ template: string; n: number }>(
      'SELECT template, COUNT(*) n FROM greeting_cards GROUP BY template ORDER BY n DESC'
    ),
    query<{ occasion: string; n: number }>(
      'SELECT occasion, COUNT(*) n FROM greeting_cards GROUP BY occasion ORDER BY n DESC'
    ),
    query<{ sender_id: string; sender_name: string; n: number; total_views: number }>(
      `SELECT sender_id, sender_name, COUNT(*) n, CAST(SUM(view_count) AS SIGNED) total_views
       FROM greeting_cards WHERE sender_id IS NOT NULL
       GROUP BY sender_id, sender_name ORDER BY n DESC LIMIT 10`
    ),
    query<{ d: string; created: number; views: number }>(
      `SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+07:00'),'%Y-%m-%d') d,
              COUNT(*) created, CAST(SUM(view_count) AS SIGNED) views
       FROM greeting_cards WHERE created_at >= ?
       GROUP BY d`, [fromISO14d]
    ),
  ])

  const totalViews = Number(viewsRow?.total ?? 0)

  // Điền đủ 14 ngày kể cả ngày 0 — tương tự cách timeseries làm
  const byDate = new Map<string, { date: string; created: number; views: number }>()
  for (let i = 13; i >= 0; i--) {
    const key = addDaysISO(todayISO(), -i)
    byDate.set(key, { date: key, created: 0, views: 0 })
  }
  for (const r of rawSeries) {
    const row = byDate.get(r.d)
    if (row) { row.created = Number(r.created); row.views = Number(r.views) }
  }

  res.json({
    success: true,
    data: {
      total,
      today,
      last_7d: last7d,
      last_30d: last30d,
      total_views: totalViews,
      cards_viewed: cardsViewed,
      anon_cards: anonCards,
      logged_in_cards: loggedInCards,
      avg_views: total > 0 ? Math.round((totalViews / total) * 10) / 10 : 0,
      templates: templateBreakdown,
      occasions: occasionBreakdown,
      top_senders: topSenders,
      series: [...byDate.values()],
    },
  })
})

// GET /v1/admin/families?page=&limit= — danh sách gia đình + gói + dung lượng, có pagination.
// Sau migration 029: free = 0đ/500MB, basic = 129k/2GB, premium = 179k/10GB, family_plus = 249k/50GB.
// expires_at NULL = chưa từng thanh toán (gói free), expires_at có giá trị = đã/đang trả phí.
router.get('/families', async (req: Request, res: Response): Promise<void> => {
  const page  = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  || '1'),  10) || 1))
  const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50))
  const offset = (page - 1) * limit
  const [families, totalRow] = await Promise.all([
    query(
      `SELECT f.id, f.name, DATE_FORMAT(f.created_at,'%Y-%m-%d') AS created_at,
              (SELECT COUNT(*) FROM family_members fm WHERE fm.family_id=f.id) AS member_count,
              s.plan, s.storage_used_bytes, s.storage_limit_bytes, s.expires_at
       FROM families f LEFT JOIN subscriptions s ON s.family_id=f.id
       ORDER BY f.created_at DESC LIMIT ${limit} OFFSET ${offset}`),
    queryOne<{ total: number }>('SELECT COUNT(*) AS total FROM families'),
  ])
  res.json({ success: true, data: { families, pagination: { page, limit, total: totalRow?.total ?? 0 } } })
})

// GET /v1/admin/transactions — thống kê giao dịch chuyển khoản nâng cấp gói
router.get('/transactions', async (req: Request, res: Response): Promise<void> => {
  const page  = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  || '1'),  10) || 1))
  const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit || '30'), 10) || 30))
  const offset = (page - 1) * limit

  const statusFilter = String(req.query.status ?? '')
  const planFilter   = String(req.query.plan   ?? '')
  const conds: string[] = []
  const params: unknown[] = []
  if (['pending', 'success', 'failed'].includes(statusFilter)) { conds.push('t.status = ?'); params.push(statusFilter) }
  if (['basic', 'premium', 'family_plus'].includes(planFilter)) { conds.push('t.plan = ?'); params.push(planFilter) }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : ''

  const [
    rows, totalRow,
    totalRevenue, revenueByPlan, revenueByStatus,
    successCount, pendingCount, failedCount,
    monthlyRevenue,
  ] = await Promise.all([
    // Danh sách giao dịch kèm thông tin gia đình
    query(
      `SELECT t.id, t.family_id, t.plan, t.amount_vnd, t.payment_method, t.status,
              t.gateway_tx_id,
              DATE_FORMAT(CONVERT_TZ(t.created_at,'+00:00','+07:00'),'%Y-%m-%d %H:%i') AS created_at,
              DATE_FORMAT(CONVERT_TZ(t.completed_at,'+00:00','+07:00'),'%Y-%m-%d %H:%i') AS completed_at,
              f.name AS family_name
       FROM transactions t
       LEFT JOIN families f ON f.id = t.family_id
       ${where}
       ORDER BY t.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      params,
    ),
    queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM transactions t ${where}`, params),
    // Tổng doanh thu (giao dịch thành công)
    queryOne<{ total: number | null }>('SELECT SUM(amount_vnd) total FROM transactions WHERE status=\'success\''),
    // Doanh thu theo gói
    query<{ plan: string; n: number; revenue: number }>(
      'SELECT plan, COUNT(*) n, CAST(SUM(amount_vnd) AS SIGNED) revenue FROM transactions WHERE status=\'success\' GROUP BY plan ORDER BY revenue DESC',
    ),
    // Số lượng theo trạng thái
    query<{ status: string; n: number }>(
      'SELECT status, COUNT(*) n FROM transactions GROUP BY status',
    ),
    count('SELECT COUNT(*) n FROM transactions WHERE status=\'success\''),
    count('SELECT COUNT(*) n FROM transactions WHERE status=\'pending\''),
    count('SELECT COUNT(*) n FROM transactions WHERE status=\'failed\''),
    // Doanh thu theo tháng (6 tháng gần nhất)
    query<{ month: string; n: number; revenue: number }>(
      `SELECT DATE_FORMAT(CONVERT_TZ(completed_at,'+00:00','+07:00'),'%Y-%m') month,
              COUNT(*) n, CAST(SUM(amount_vnd) AS SIGNED) revenue
       FROM transactions
       WHERE status='success' AND completed_at >= NOW() - INTERVAL 6 MONTH
       GROUP BY month ORDER BY month ASC`,
    ),
  ])

  res.json({
    success: true,
    data: {
      transactions: rows,
      pagination: { page, limit, total: totalRow?.total ?? 0 },
      summary: {
        total_revenue: Number(totalRevenue?.total ?? 0),
        success: successCount,
        pending: pendingCount,
        failed: failedCount,
        total: successCount + pendingCount + failedCount,
      },
      revenue_by_plan: revenueByPlan,
      status_breakdown: revenueByStatus,
      monthly_revenue: monthlyRevenue,
    },
  })
})

// GET /v1/admin/partner-requests — danh sách yêu cầu hợp tác (admin xem)
router.get('/partner-requests', async (req: Request, res: Response): Promise<void> => {
  const page   = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  || '1'),  10) || 1))
  const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20))
  const offset = (page - 1) * limit
  const status = String(req.query.status ?? '')

  const conds: string[] = []
  const params: unknown[] = []
  if (['new', 'contacted', 'closed'].includes(status)) {
    conds.push('status = ?')
    params.push(status)
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : ''

  const [rows, totalRow] = await Promise.all([
    query(
      `SELECT id, full_name, email, phone, org_name, message, status, note,
              DATE_FORMAT(created_at,'%Y-%m-%d %H:%i') AS created_at
       FROM partner_requests ${where}
       ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      params
    ),
    queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM partner_requests ${where}`, params),
  ])

  res.json({ success: true, data: { requests: rows, pagination: { page, limit, total: totalRow?.total ?? 0 } } })
})

// PATCH /v1/admin/partner-requests/:id — cập nhật trạng thái + ghi chú
router.patch('/partner-requests/:id', async (req: Request, res: Response): Promise<void> => {
  const { status, note } = (req.body ?? {}) as { status?: unknown; note?: unknown }
  if (!['new', 'contacted', 'closed'].includes(String(status ?? ''))) {
    res.status(400).json({ success: false, error: 'status phải là: new | contacted | closed' }); return
  }
  const target = await queryOne<{ id: string }>('SELECT id FROM partner_requests WHERE id=?', [req.params.id])
  if (!target) { res.status(404).json({ success: false, error: 'Không tìm thấy yêu cầu' }); return }

  const noteVal = typeof note === 'string' ? note.slice(0, 1000) : null
  await query('UPDATE partner_requests SET status=?, note=? WHERE id=?', [status, noteVal, req.params.id])
  const updated = await queryOne(
    `SELECT id, full_name, email, phone, org_name, status, note,
            DATE_FORMAT(created_at,'%Y-%m-%d %H:%i') AS created_at
     FROM partner_requests WHERE id=?`, [req.params.id])
  res.json({ success: true, data: { request: updated } })
})

export default router
