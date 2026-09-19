import { Router, Request, Response } from 'express'
import { query, queryOne } from '../config/db'
import { requireAuth, requireAdmin, requireReportAccess, invalidateLockCache } from '../middleware/auth'
import { todayISO, addDaysISO, vnMidnightUTC } from '../utils/dateUtils'

// ── Quản trị hệ thống (users.is_admin) ───────────────────────────────────────
// Mọi route đều yêu cầu đăng nhập. Các route CHỈ ĐỌC (overview/timeseries/users/families) dùng
// requireReportAccess — is_admin=1 hoặc users.can_view_reports=1 đều xem được (tách quyền "chỉ xem
// báo cáo" khỏi quyền quản trị đầy đủ). Route THAY ĐỔI dữ liệu (khoá/mở khoá, cấp/thu quyền admin)
// bắt buộc requireAdmin riêng — người chỉ có can_view_reports không gọi được.
const router = Router()
router.use(requireAuth)

interface CountRow { n: number }
const count = async (sql: string, params: unknown[] = []): Promise<number> =>
  (await queryOne<CountRow>(sql, params))?.n ?? 0

// GET /v1/admin/overview — số liệu tổng quan toàn hệ thống
router.get('/overview', requireReportAccess, async (_req: Request, res: Response): Promise<void> => {
  const [
    totalUsers, newUsers7d, activeUsers7d, lockedUsers, adminUsers,
    totalFamilies, totalMemories, totalPhotos, totalGreetings, totalEvents,
    webVisitsToday, webVisits7d, webUsers7d, appUsers7d,
  ] = await Promise.all([
    count('SELECT COUNT(*) n FROM users'),
    count('SELECT COUNT(*) n FROM users WHERE created_at >= NOW() - INTERVAL 7 DAY'),
    count('SELECT COUNT(*) n FROM users WHERE last_active_at >= NOW() - INTERVAL 7 DAY'),
    count('SELECT COUNT(*) n FROM users WHERE is_locked=1'),
    count('SELECT COUNT(*) n FROM users WHERE is_admin=1'),
    count('SELECT COUNT(*) n FROM families'),
    count('SELECT COUNT(*) n FROM memories'),
    count('SELECT COUNT(*) n FROM photos'),
    count('SELECT COUNT(*) n FROM greetings'),
    count('SELECT COUNT(*) n FROM calendar_events'),
    // "Lượt vào web" chỉ đếm kind='visit' (mỗi phiên mở web 1 dòng) — kind='activity' là gọi API.
    // Bug thật: trước đây dùng CURDATE() — MySQL (Docker, không set TZ) tính theo giờ UTC của server
    // DB, không phải giờ VN, nên từ 00:00–07:00 giờ VN mỗi ngày "hôm nay" bị lệch về hôm qua. Dùng
    // mốc 00:00 giờ VN quy đổi UTC (vnMidnightUTC) để khớp với cách "hôm nay" được tính ở mọi nơi
    // khác trong app (todayISO()).
    count('SELECT COUNT(*) n FROM visit_logs WHERE platform=\'web\' AND kind=\'visit\' AND created_at >= ?', [vnMidnightUTC(todayISO())]),
    count("SELECT COUNT(*) n FROM visit_logs WHERE platform='web' AND kind='visit' AND created_at >= NOW() - INTERVAL 7 DAY"),
    count("SELECT COUNT(DISTINCT user_id) n FROM visit_logs WHERE platform='web' AND user_id IS NOT NULL AND created_at >= NOW() - INTERVAL 7 DAY"),
    count("SELECT COUNT(DISTINCT user_id) n FROM visit_logs WHERE platform='app' AND user_id IS NOT NULL AND created_at >= NOW() - INTERVAL 7 DAY"),
  ])

  const storage = await queryOne<{ total: number | null }>('SELECT SUM(storage_used_bytes) AS total FROM subscriptions')
  const plans = await query<{ plan: string; n: number }>('SELECT plan, COUNT(*) n FROM subscriptions GROUP BY plan')

  res.json({
    success: true,
    data: {
      users:    { total: totalUsers, new_7d: newUsers7d, active_7d: activeUsers7d, locked: lockedUsers, admins: adminUsers },
      families: { total: totalFamilies },
      content:  { memories: totalMemories, photos: totalPhotos, greetings: totalGreetings, events: totalEvents, storage_bytes: Number(storage?.total ?? 0) },
      visits:   { web_today: webVisitsToday, web_7d: webVisits7d, web_users_7d: webUsers7d, app_users_7d: appUsers7d },
      plans,
    },
  })
})

// GET /v1/admin/timeseries?days=14 — số liệu theo ngày cho biểu đồ (7–60 ngày)
router.get('/timeseries', requireReportAccess, async (req: Request, res: Response): Promise<void> => {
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
       WHERE created_at >= ? GROUP BY d`, [fromUTC]),
    query<{ d: string; platform: string; n: number }>(
      `SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+07:00'),'%Y-%m-%d') d, platform, COUNT(*) n FROM visit_logs
       WHERE kind='visit' AND created_at >= ? GROUP BY d, platform`, [fromUTC]),
    query<{ d: string; n: number }>(
      `SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+07:00'),'%Y-%m-%d') d, COUNT(DISTINCT user_id) n FROM visit_logs
       WHERE user_id IS NOT NULL AND created_at >= ? GROUP BY d`, [fromUTC]),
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
router.get('/users', requireReportAccess, async (req: Request, res: Response): Promise<void> => {
  const search = String(req.query.search ?? '').trim()
  const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit))  || 50))
  // offset cực lớn nội suy vào SQL LIMIT/OFFSET dạng số khoa học gây crash 500 — xem chú thích chi
  // tiết ở memory.ts GET /:fid/memories (cùng lỗi, cùng cách sửa).
  const offset = Math.min(100_000_000, Math.max(0, parseInt(String(req.query.offset)) || 0))

  // '%'/'_' là ký tự đại diện SQL LIKE — escape để tìm kiếm literal (không phải lỗ hổng injection,
  // đã dùng bind param, chỉ tránh "%"/"_" bị hiểu nhầm thành wildcard). Xem search.ts escapeLike().
  const escapedSearch = search.replace(/[\\%_]/g, c => `\\${c}`)
  const where  = search ? 'WHERE u.name LIKE ? OR u.phone LIKE ? OR u.email LIKE ?' : ''
  const params = search ? Array(3).fill(`%${escapedSearch}%`) : []

  const users = await query(
    `SELECT u.id, u.name, u.phone, u.email, u.role, u.avatar_url, u.is_admin, u.is_locked, u.can_view_reports,
            DATE_FORMAT(u.created_at,'%Y-%m-%d') AS created_at,
            DATE_FORMAT(u.last_active_at,'%Y-%m-%d %H:%i') AS last_active_at,
            (SELECT COUNT(*) FROM family_members fm WHERE fm.user_id=u.id) AS family_count
     FROM users u ${where}
     ORDER BY u.created_at DESC
     LIMIT ${limit} OFFSET ${offset}`, params)
  const total = await count(`SELECT COUNT(*) n FROM users u ${where}`, params)

  res.json({ success: true, data: { users, total } })
})

// PATCH /v1/admin/users/:id — khóa/mở tài khoản, cấp/thu quyền admin, cấp/thu quyền chỉ-xem-báo-cáo.
// Chỉ requireAdmin (full quyền) mới gọi được — người chỉ có can_view_reports không tự cấp/thu quyền
// cho bất kỳ ai, kể cả chính mình, dù đọc được danh sách người dùng qua GET /users ở trên.
router.patch('/users/:id', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { is_locked, is_admin, can_view_reports } = req.body as
    { is_locked?: boolean; is_admin?: boolean; can_view_reports?: boolean }
  const targetId = req.params.id

  if (targetId === req.user!.id) {
    res.status(400).json({ success: false, error: 'Không thể tự khóa hoặc tự thu quyền của chính mình' }); return
  }
  const target = await queryOne<{ id: string }>('SELECT id FROM users WHERE id=?', [targetId])
  if (!target) { res.status(404).json({ success: false, error: 'Không tìm thấy người dùng' }); return }

  if (typeof is_locked === 'boolean') {
    await query('UPDATE users SET is_locked=? WHERE id=?', [is_locked ? 1 : 0, targetId])
    // Khóa thì thu hồi luôn refresh token — hết hạn access token là văng ra hẳn
    if (is_locked) await query('DELETE FROM refresh_tokens WHERE user_id=?', [targetId])
    // Xoá cache is_locked của requireAuth ngay — khoá/mở khoá có hiệu lực NGAY cho access token đang
    // dùng, thay vì chờ tối đa 30s (LOCK_CHECK_INTERVAL_MS) mới tra lại DB.
    invalidateLockCache(targetId)
  }
  if (typeof is_admin === 'boolean') {
    await query('UPDATE users SET is_admin=? WHERE id=?', [is_admin ? 1 : 0, targetId])
  }
  if (typeof can_view_reports === 'boolean') {
    await query('UPDATE users SET can_view_reports=? WHERE id=?', [can_view_reports ? 1 : 0, targetId])
  }

  const user = await queryOne(
    `SELECT id, name, phone, email, role, avatar_url, is_admin, is_locked, can_view_reports FROM users WHERE id=?`, [targetId])
  res.json({ success: true, data: { user } })
})

// GET /v1/admin/families — danh sách gia đình + gói + dung lượng
// Trả thêm expires_at: subscriptions.plan KHÔNG đủ để biết gia đình có đang TRẢ TIỀN hay không —
// plan mặc định là 'free' (ENUM DEFAULT), nhưng gói "free" nội bộ lại hiển thị/tính giá là "BASIC"
// 129.000đ/tháng (xem PLAN_META ở subscription.ts) — nghĩa là 1 gia đình vừa thanh toán thật cho
// gói Basic và 1 gia đình chưa từng trả đồng nào đều có plan='free' giống hệt nhau, KHÔNG phân
// biệt được qua cột plan. Tín hiệu đúng để biết "đang trả phí" là expires_at (checkout POST
// /subscriptions/checkout luôn set expires_at = +30 ngày; gia đình chưa từng checkout thì
// expires_at NULL). Trước đây admin dashboard chỉ nhìn plan==='free' để quyết định hiện 👑/màu —
// coi MỌI gia đình gói Basic (kể cả vừa trả 129k) giống hệt gia đình chưa từng trả tiền.
router.get('/families', requireReportAccess, async (_req: Request, res: Response): Promise<void> => {
  const families = await query(
    `SELECT f.id, f.name, DATE_FORMAT(f.created_at,'%Y-%m-%d') AS created_at,
            (SELECT COUNT(*) FROM family_members fm WHERE fm.family_id=f.id) AS member_count,
            s.plan, s.storage_used_bytes, s.storage_limit_bytes, s.expires_at
     FROM families f LEFT JOIN subscriptions s ON s.family_id=f.id
     ORDER BY f.created_at DESC LIMIT 200`)
  res.json({ success: true, data: { families } })
})

export default router
