import { Router, Request, Response } from 'express'
import { v4 as uuid } from 'uuid'
import path from 'path'
import fs from 'fs'
import { query, queryOne } from '../config/db'
import { requireAuth, requireFamilyMember } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import { todayISO, parseISO } from '../utils/dateUtils'
import { createNotification, notifyOtherFamilyMembers } from '../utils/notify'
import { AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, MAX_AUDIO_SECONDS, MAX_UPLOAD_BYTES } from '../config/uploadTypes'

const router = Router()
const BASE_URL = process.env.PUBLIC_BASE_URL || 'http://localhost:3000'
const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')

// Xoá dòng DB (memory/photo) trước đây không xoá file vật lý trong uploads/ — ảnh rò rỉ vĩnh viễn
// trên đĩa dù storage_used_bytes đã được trừ đúng (khác 2 khái niệm: dung lượng TÍNH PHÍ đã đúng,
// nhưng dung lượng THẬT trên ổ đĩa server thì không bao giờ giảm). Best-effort — lỗi xoá file (đã
// mất sẵn, hoặc URL không phải file local) không được làm hỏng việc xoá dữ liệu chính.
function deleteLocalUploadFile(url: string | null | undefined): void {
  if (!url) return
  const fileName = path.basename(url)
  fs.unlink(path.join(uploadsDir, fileName), () => {})
}

// 120/10 phút ≈ 60 ảnh (2 presigned/ảnh: thumbnail+full) — đủ rộng cho upload hàng loạt thật,
// vẫn chặn được spam tạo vô hạn dòng upload_tokens (route này trước đây không có rate limit,
// khác với các route auth khác đã áp dụng).
const presignedLimiter = rateLimit({ windowMs: 10 * 60_000, max: 120, message: 'Bạn tải lên quá nhiều trong thời gian ngắn. Vui lòng thử lại sau ít phút.' })

// Hàng đợi offline (app di động) có thể gửi lại POST /:fid/memories nếu lần trước response bị mất
// do mất mạng giữa chừng dù server đã tạo kỷ niệm thành công — trước đây route này không có chống
// ghi trùng nào (khác POST /checkout đã có CHECKOUT_IDEMPOTENCY_WINDOW_SEC), nên mỗi lần gửi lại sẽ
// tạo thêm 1 kỷ niệm trùng lặp. Cửa sổ ngắn (60s) vì đây chỉ để chặn retry ngay sau đó, không nhằm
// chặn người dùng cố ý tạo 2 kỷ niệm cùng tên ở 2 thời điểm khác nhau.
const MEMORY_CREATE_IDEMPOTENCY_WINDOW_SEC = 60

// GET /v1/families/:fid/memories/calendar-dots?start=YYYY-MM-DD&end=YYYY-MM-DD
// Trả về số lượng kỷ niệm theo từng ngày trong khoảng — dùng để vẽ dot trên ô lịch.
// Đăng ký TRƯỚC route /:fid/memories để không bị /:mid nuốt (cùng path shape).
router.get('/:fid/memories/calendar-dots', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { start, end } = req.query as { start?: string; end?: string }
  if (!start || !end) { res.status(400).json({ success: false, error: 'start và end là bắt buộc' }); return }
  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
  const groupId = familyGroup?.family_group_id ?? null
  const rows = await query<{ date: string; count: number }>(
    `SELECT DATE_FORMAT(m.event_date,'%Y-%m-%d') AS date, COUNT(*) AS count
     FROM memories m
     WHERE (m.family_id=? OR (m.visibility_scope='group' AND m.family_group_id=?))
       AND m.event_date IS NOT NULL AND m.event_date >= ? AND m.event_date <= ?
     GROUP BY DATE_FORMAT(m.event_date,'%Y-%m-%d')`,
    [req.params.fid, groupId, start, end]
  )
  const dots: Record<string, number> = {}
  for (const r of rows) dots[r.date] = Number(r.count)
  res.json({ success: true, data: { dots } })
})

// GET /v1/families/:fid/memories/by-range?from=YYYY-MM-DD&to=YYYY-MM-DD
// Kỷ niệm trong khoảng ngày kèm ảnh bìa + vài ảnh nhỏ — để Lịch hiện ảnh thật trên từng ngày (thay cho chấm đếm).
// Cùng phạm vi xem với GET /memories. Khoảng tối đa 400 ngày, tối đa 500 kỷ niệm. Đăng ký TRƯỚC /:fid/memories/:mid.
router.get('/:fid/memories/by-range', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { from, to } = req.query as { from?: string; to?: string }
  const dateRe = /^\d{4}-\d{2}-\d{2}$/
  if (!from || !to || !dateRe.test(from) || !dateRe.test(to)) { res.status(400).json({ success: false, error: 'from và to là bắt buộc, dạng YYYY-MM-DD' }); return }
  if (from > to || (Date.parse(to) - Date.parse(from)) / 86_400_000 > 400) { res.status(400).json({ success: false, error: 'Khoảng ngày không hợp lệ (tối đa 400 ngày)' }); return }

  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
  const memories = await query<Record<string, unknown>>(
    `SELECT m.id, m.title, DATE_FORMAT(m.event_date,'%Y-%m-%d') AS event_date, m.cover_photo_url, m.family_id, m.visibility_scope,
            (SELECT COUNT(*) FROM photos WHERE memory_id = m.id) AS photo_count
     FROM memories m
     WHERE (m.family_id=? OR (m.visibility_scope='group' AND m.family_group_id=?))
       AND m.event_date IS NOT NULL AND m.event_date >= ? AND m.event_date <= ?
     ORDER BY m.event_date ASC, m.created_at ASC
     LIMIT 500`,
    [req.params.fid, familyGroup?.family_group_id ?? null, from, to]
  )
  // Tối đa 3 ảnh nhỏ cho mỗi kỷ niệm (một truy vấn chung, không N+1)
  const ids = memories.map(m => String(m.id))
  const thumbs = new Map<string, string[]>()
  if (ids.length > 0) {
    const rows = await query<{ memory_id: string; thumbnail_url: string }>(
      `SELECT memory_id, thumbnail_url FROM photos WHERE memory_id IN (${ids.map(() => '?').join(',')}) ORDER BY created_at ASC`,
      ids
    )
    for (const r of rows) {
      const list = thumbs.get(r.memory_id) ?? []
      if (list.length < 3) { list.push(r.thumbnail_url); thumbs.set(r.memory_id, list) }
    }
  }
  res.json({ success: true, data: { memories: memories.map(m => ({ ...m, thumbnails: thumbs.get(String(m.id)) ?? [] })) } })
})

// GET /v1/families/:fid/photos?page=&limit=&from=&to=&sort=
// Danh sách ảnh phẳng của cả nhà (không qua từng kỷ niệm) cho trang "Ảnh" và bộ chọn ảnh bìa.
// Phạm vi xem giống GET /memories: ảnh của kỷ niệm trong nhánh này + kỷ niệm phạm vi 'group' cùng dòng họ.
// Ngày hiển thị = ngày chụp (taken_at) nếu có, không thì ngày kỷ niệm, không thì ngày tải lên.
router.get('/:fid/photos', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const pageNum = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page ?? '1'), 10) || 1))
  const limitNum = Math.min(60, Math.max(1, parseInt(String(req.query.limit ?? '30'), 10) || 30))
  const offset = (pageNum - 1) * limitNum
  const { from, to } = req.query as { from?: string; to?: string }
  const sortDir = req.query.sort === 'oldest' ? 'ASC' : 'DESC'
  const dateRe = /^\d{4}-\d{2}-\d{2}$/
  if ((from && !dateRe.test(from)) || (to && !dateRe.test(to))) { res.status(400).json({ success: false, error: 'from/to phải có dạng YYYY-MM-DD' }); return }

  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
  const params: unknown[] = [req.params.fid, familyGroup?.family_group_id ?? null]
  const dateExpr = 'COALESCE(DATE(p.taken_at), m.event_date, DATE(p.created_at))'
  let where = "WHERE (m.family_id=? OR (m.visibility_scope='group' AND m.family_group_id=?))"
  if (from) { where += ` AND ${dateExpr} >= ?`; params.push(from) }
  if (to) { where += ` AND ${dateExpr} <= ?`; params.push(to) }

  // Lấy dư 1 dòng để biết còn trang sau mà không cần COUNT(*) trên bảng lớn.
  const rows = await query<Record<string, unknown>>(
    `SELECT p.id, p.memory_id, p.original_url, p.thumbnail_url,
            DATE_FORMAT(${dateExpr},'%Y-%m-%d') AS date, m.title AS memory_title
     FROM photos p
     JOIN memories m ON m.id = p.memory_id
     ${where}
     ORDER BY ${dateExpr} ${sortDir}, p.created_at ${sortDir}, p.id ${sortDir}
     LIMIT ${limitNum + 1} OFFSET ${offset}`,
    params
  )
  const hasMore = rows.length > limitNum
  res.json({ success: true, data: { photos: rows.slice(0, limitNum), pagination: { page: pageNum, limit: limitNum, has_more: hasMore } } })
})

// GET /v1/families/:fid/memories
router.get('/:fid/memories', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // page không có chặn trên trước đây — page cực lớn (vd 1e26) khi parseInt ra number rồi nội suy
  // thẳng vào chuỗi SQL LIMIT/OFFSET sẽ được JS in ra dạng khoa học ("1e+26"), làm câu SQL sai cú
  // pháp và crash 500 thay vì trả về danh sách rỗng. Phát hiện khi test biên page=99999999999999999999999999
  // qua API thật. Chặn ở 1 triệu (dư sức cho phân trang thật, offset tối đa vẫn là số nguyên bình thường).
  const pageNum  = Math.min(1_000_000, Math.max(1, parseInt(String(req.query.page  ?? '1'),  10) || 1))
  const limitNum = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? '20'), 10) || 20))
  const offset   = (pageNum - 1) * limitNum
  const { month, uploaded_by, event_id, person_id } = req.query as { month?: string; uploaded_by?: string; event_id?: string; person_id?: string }

  // Sắp xếp theo thời gian: 'oldest' = cũ→mới (ASC), mặc định 'newest' = mới→cũ (DESC).
  // Chỉ nhận đúng 2 giá trị → an toàn để nội suy trực tiếp vào ORDER BY (không SQL injection).
  const sortDir = req.query.sort === 'oldest' ? 'ASC' : 'DESC'

  // Nội dung phạm vi 'group' (giỗ tổ, họp mặt cả dòng họ — ADR-0011) hiển thị trong MỌI nhánh cùng
  // family_group_id, không chỉ nhánh đã tạo ra nó. family_group_id lấy từ chính :fid (đã xác thực
  // qua requireFamilyMember), không nhận từ query string — không có rủi ro IDOR.
  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])

  const params: unknown[] = [req.params.fid, familyGroup?.family_group_id ?? null]
  let where = "WHERE (m.family_id=? OR (m.visibility_scope='group' AND m.family_group_id=?))"

  if (month) {
    where += ' AND DATE_FORMAT(m.event_date,\'%Y-%m\')=?'
    params.push(month)
  }
  if (uploaded_by) {
    where += ' AND m.created_by=?'
    params.push(uploaded_by)
  }
  if (event_id) {
    where += ' AND m.event_id=?'
    params.push(event_id)
  }
  // Lọc theo người trên cây (TASK-046): chỉ kỷ niệm đã gắn người này; phạm vi xem vẫn do mệnh đề WHERE ở trên quyết định.
  if (typeof person_id === 'string' && person_id) {
    where += ' AND EXISTS (SELECT 1 FROM memory_persons mp WHERE mp.memory_id = m.id AND mp.person_id = ?)'
    params.push(person_id)
  }

  // Subquery for photo_count avoids GROUP BY so MySQL can use (family_id, event_date) index for sort+limit
  // LEFT JOIN families lấy tên nhánh đã tạo — cần cho web/mobile gắn nhãn "nhánh X" khi hiển thị kỷ
  // niệm phạm vi 'group' được tạo ở 1 nhánh khác nhánh đang xem (ADR-0013). LEFT JOIN (không INNER)
  // vì về lý thuyết family_id có thể trỏ tới 1 family đã xoá — không để mất cả dòng kỷ niệm chỉ vì
  // thiếu tên nhánh.
  const memories = await query(
    `SELECT m.id, m.title, m.description, DATE_FORMAT(m.event_date,'%Y-%m-%d') AS event_date, m.location, m.cover_photo_url, m.created_at,
            m.family_id, m.visibility_scope, m.event_id, f.name AS family_name,
            ce.title AS event_title,
            (SELECT COUNT(*) FROM photos WHERE memory_id = m.id) AS photo_count,
            (SELECT COUNT(*) FROM memory_comments WHERE memory_id = m.id) AS comment_count,
            (SELECT COUNT(*) FROM memory_reactions WHERE memory_id = m.id) AS reaction_count,
            (SELECT reaction FROM memory_reactions WHERE memory_id = m.id AND user_id = ?) AS user_reaction,
            u.id AS creator_id, u.name AS creator_name
     FROM memories m
     LEFT JOIN users u ON m.created_by = u.id
     LEFT JOIN families f ON m.family_id = f.id
     LEFT JOIN calendar_events ce ON m.event_id = ce.id
     ${where}
     ORDER BY m.event_date ${sortDir}, m.created_at ${sortDir}
     LIMIT ${limitNum} OFFSET ${offset}`,
    [req.user!.id, ...params]
  )
  const countRows = await query<{ total: number }>(`SELECT COUNT(*) AS total FROM memories m ${where}`, params)
  const total = countRows[0]?.total ?? 0
  const shaped = (memories as Record<string, unknown>[]).map(m => ({
    ...m,
    created_by: { id: m.creator_id, name: m.creator_name },
  }))
  res.json({ success: true, data: { memories: shaped, pagination: { page: pageNum, limit: limitNum, total } } })
})

// POST /v1/families/:fid/memories
router.post('/:fid/memories', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { title, event_date, description, visibility_scope, event_id } = req.body as { title?: string; event_date?: string; description?: string; visibility_scope?: string; event_id?: string }
  if (!title?.trim()) { res.status(400).json({ success: false, error: 'title là bắt buộc' }); return }

  const recentMemory = await queryOne<{ id: string }>(
    `SELECT id FROM memories
     WHERE family_id=? AND created_by=? AND title=? AND created_at >= (NOW() - INTERVAL ? SECOND)
     ORDER BY created_at DESC LIMIT 1`,
    [req.params.fid, req.user!.id, title.trim(), MEMORY_CREATE_IDEMPOTENCY_WINDOW_SEC],
  )
  if (recentMemory) {
    const memory = await _memoryRow(recentMemory.id, req.params.fid)
    res.status(200).json({ success: true, data: { memory } })
    return
  }

  // Phạm vi hiển thị (ADR-0011): 'group' = cả dòng họ xem được (giỗ tổ, họp mặt), mặc định 'family'
  // = chỉ riêng nhánh này (hành vi cũ, không đổi). family_group_id luôn lấy từ DB theo :fid, không
  // nhận trực tiếp từ client — tránh gắn nội dung vào 1 dòng họ mà người tạo không thực sự thuộc về.
  const isGroupScope = visibility_scope === 'group'
  const familyGroup = isGroupScope
    ? await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
    : null

  // Xác thực event_id nếu có — event phải thuộc gia đình này hoặc dòng họ chung
  let validEventId: string | null = null
  if (event_id) {
    const evRow = await queryOne<{ id: string }>(
      'SELECT id FROM calendar_events WHERE id=? AND family_id=?', [event_id, req.params.fid]
    )
    if (evRow) validEventId = event_id
  }

  const mid = uuid()
  await query(
    'INSERT INTO memories (id, family_id, title, description, event_date, created_by, visibility_scope, family_group_id, event_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [mid, req.params.fid, title.trim(), description ?? null, event_date ?? null, req.user!.id,
     familyGroup ? 'group' : 'family', familyGroup?.family_group_id ?? null, validEventId]
  )
  const memory = await _memoryRow(mid, req.params.fid)
  const creatorName = (memory as Record<string, unknown> | null)?.creator_name as string | undefined
  await notifyOtherFamilyMembers({
    familyId: req.params.fid,
    excludeUserId: req.user!.id,
    type: 'memory',
    title: `${creatorName?.trim() || 'Người thân'} vừa thêm kỷ niệm mới 📸`,
    body: title.trim(),
    data: { memory_id: mid },
  })
  res.status(201).json({ success: true, data: { memory } })
})

// GET /v1/families/:fid/memories/on-this-day — kỷ niệm cùng ngày-tháng ở các năm trước ("Ngày này
// năm xưa"). Đăng ký TRƯỚC route /:mid bên dưới — cùng shape path nên Express khớp theo thứ tự
// khai báo, đăng ký sau "on-this-day" sẽ bị route /:mid nuốt mất (coi "on-this-day" là mid).
router.get('/:fid/memories/on-this-day', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // Ngày LOCAL giờ VN (todayISO) — không dùng CURDATE() của MySQL vì có thể lệch timezone server DB.
  const { year, month, day } = parseISO(todayISO())
  // Bug thật (2026-09-23): thiếu điều kiện visibility_scope='group' — kỷ niệm "cả dòng họ" tạo ở
  // nhánh khác (ADR-0011) không bao giờ hiện ở "Ngày này năm xưa", dù hiện bình thường ở Timeline
  // (GET /:fid/memories đã có điều kiện này). Khớp đúng pattern đó.
  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
  const groupId = familyGroup?.family_group_id ?? null
  const memories = await query<Record<string, unknown>>(
    `SELECT m.id, m.title, m.description, DATE_FORMAT(m.event_date,'%Y-%m-%d') AS event_date,
            m.location, m.cover_photo_url, m.family_id, f.name AS family_name,
            (SELECT COUNT(*) FROM photos WHERE memory_id = m.id) AS photo_count,
            (? - YEAR(m.event_date)) AS years_ago
     FROM memories m
     LEFT JOIN families f ON m.family_id = f.id
     WHERE (m.family_id=? OR (m.visibility_scope='group' AND m.family_group_id=?)) AND m.event_date IS NOT NULL
       AND MONTH(m.event_date)=? AND DAY(m.event_date)=? AND YEAR(m.event_date)<?
     ORDER BY m.event_date DESC
     LIMIT 10`,
    [year, req.params.fid, groupId, month, day, year]
  )
  res.json({ success: true, data: { memories } })
})

// GET /v1/families/:fid/memories/search?q= — tìm nhanh kỷ niệm theo tiêu đề (cho command palette).
// Đăng ký TRƯỚC /:mid — cùng shape, "search" bị bắt nhầm là mid nếu đăng ký sau.
router.get('/:fid/memories/search', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const q = String(req.query.q ?? '').trim()
  if (!q) { res.json({ success: true, data: { memories: [] } }); return }
  const like = `%${q.replace(/%/g, '\\%').replace(/_/g, '\\_')}%`
  const familyGroup = await queryOne<{ family_group_id: string }>('SELECT family_group_id FROM families WHERE id=?', [req.params.fid])
  const memories = await query(
    `SELECT m.id, m.title, m.event_date, m.cover_photo_url,
            (SELECT COUNT(*) FROM photos WHERE memory_id=m.id) AS photo_count
     FROM memories m
     WHERE (m.family_id=? OR (m.visibility_scope='group' AND m.family_group_id=?))
       AND (m.title LIKE ? OR m.description LIKE ?
            OR EXISTS (SELECT 1 FROM memory_audio a WHERE a.memory_id = m.id AND a.transcript LIKE ?))
     ORDER BY m.event_date DESC LIMIT 8`,
    [req.params.fid, familyGroup?.family_group_id ?? null, like, like, like]
  )
  res.json({ success: true, data: { memories } })
})

// GET /v1/families/:fid/memories/:mid
router.get('/:fid/memories/:mid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const raw = await _memoryRow(req.params.mid, req.params.fid)
  if (!raw) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }
  const memory = { ...raw, created_by: { id: (raw as Record<string,unknown>).creator_id, name: (raw as Record<string,unknown>).creator_name } }

  const rawPhotos = await query<Record<string, unknown>>(
    `SELECT p.id, p.original_url, p.thumbnail_url, p.file_size_bytes, p.taken_at,
            u.id AS uploader_id, u.name AS uploader_name
     FROM photos p LEFT JOIN users u ON p.uploaded_by = u.id
     WHERE p.memory_id=? ORDER BY p.created_at ASC`, [req.params.mid]
  )
  const photos = rawPhotos.map(p => ({
    ...p,
    uploaded_by: { id: p.uploader_id, name: p.uploader_name },
  }))

  const rawAudio = await query<Record<string, unknown>>(
    `SELECT a.id, a.audio_url, a.duration_sec, a.file_size_bytes, a.transcript, a.transcript_source, a.transcript_status,
            a.transcript_error, a.created_at, u.id AS creator_id, u.name AS creator_name
     FROM memory_audio a LEFT JOIN users u ON a.created_by = u.id
     WHERE a.memory_id=? ORDER BY a.created_at ASC`, [req.params.mid]
  )
  const audio = rawAudio.map(a => ({
    id: a.id, audio_url: a.audio_url, duration_sec: a.duration_sec, file_size_bytes: a.file_size_bytes,
    transcript: a.transcript, transcript_source: a.transcript_source ?? 'none', transcript_status: a.transcript_status ?? 'none',
    transcript_error: a.transcript_error ?? null, created_at: a.created_at, created_by: { id: a.creator_id, name: a.creator_name },
  }))

  const [commentCountRow, reactionCountRow, myReaction] = await Promise.all([
    queryOne<{ total: number }>('SELECT COUNT(*) AS total FROM memory_comments WHERE memory_id=?', [req.params.mid]),
    queryOne<{ total: number }>('SELECT COUNT(*) AS total FROM memory_reactions WHERE memory_id=?', [req.params.mid]),
    queryOne<{ reaction: string }>('SELECT reaction FROM memory_reactions WHERE memory_id=? AND user_id=?', [req.params.mid, req.user!.id]),
  ])

  res.json({
    success: true,
    data: {
      memory: {
        ...memory,
        photos,
        audio,
        comment_count: commentCountRow?.total ?? 0,
        reaction_count: reactionCountRow?.total ?? 0,
        user_reaction: myReaction?.reaction ?? null,
      },
    },
  })
})

// GET /v1/families/:fid/memories/:mid/comments
router.get('/:fid/memories/:mid/comments', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const comments = await query<Record<string, unknown>>(
    `SELECT c.id, c.content, c.created_at, u.id AS user_id, u.name AS user_name, u.avatar_url AS user_avatar_url
     FROM memory_comments c INNER JOIN users u ON c.user_id = u.id
     WHERE c.memory_id=? AND c.family_id=? ORDER BY c.created_at ASC`,
    [req.params.mid, req.params.fid],
  )
  const shaped = comments.map(c => ({
    id: c.id,
    content: c.content,
    created_at: c.created_at,
    user: { id: c.user_id, name: c.user_name, avatar_url: c.user_avatar_url },
  }))
  res.json({ success: true, data: { comments: shaped } })
})

/**
 * "Là ông bà" = vai trò TÀI KHOẢN `elder` HOẶC vai trò TRONG GIA ĐÌNH `elder` (TASK-054). Hai nguồn từng lệch nhau: ông bà tự tạo gia đình
 * có vai trò gia đình `admin` (chỉ kiểm vai trò gia đình sẽ cho bình luận), còn con cháu bị đổi vai trò gia đình thành `elder` thì giao diện
 * cũ vẫn hiện ô nhập. Tra DB cho vai trò tài khoản (JWT có thể cũ — người dùng chọn vai trò sau khi đã có token).
 */
async function isElderActor(req: Request): Promise<boolean> {
  if (req.familyRole === 'elder') return true
  const u = await queryOne<{ role: string }>('SELECT role FROM users WHERE id=?', [req.user!.id])
  return u?.role === 'elder'
}

// POST /v1/families/:fid/memories/:mid/comments
router.post('/:fid/memories/:mid/comments', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // Thiết kế: "thả tim cho cả 2 vai, bình luận chỉ Con cháu" (Con cháu và Bố mẹ như nhau).
  if (await isElderActor(req)) { res.status(403).json({ success: false, error: 'Tính năng này dành cho Con cháu' }); return }
  const { content } = req.body as { content?: string }
  if (!content?.trim()) { res.status(400).json({ success: false, error: 'content là bắt buộc' }); return }

  const memory = await queryOne<{ id: string; created_by: string; title: string }>(
    'SELECT id, created_by, title FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid],
  )
  if (!memory) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }

  const cid = uuid()
  await query(
    'INSERT INTO memory_comments (id, memory_id, family_id, user_id, content) VALUES (?, ?, ?, ?, ?)',
    [cid, req.params.mid, req.params.fid, req.user!.id, content.trim().slice(0, 1000)],
  )
  const row = await queryOne<Record<string, unknown>>(
    `SELECT c.id, c.content, c.created_at, u.id AS user_id, u.name AS user_name, u.avatar_url AS user_avatar_url
     FROM memory_comments c INNER JOIN users u ON c.user_id = u.id WHERE c.id=?`, [cid],
  )
  const comment = row ? {
    id: row.id, content: row.content, created_at: row.created_at,
    user: { id: row.user_id, name: row.user_name, avatar_url: row.user_avatar_url },
  } : null

  // Chỉ báo cho người tạo kỷ niệm (không phải cả gia đình) — tránh spam thông báo khi
  // 1 kỷ niệm có nhiều bình luận qua lại giữa những người khác không phải chủ kỷ niệm.
  if (memory.created_by !== req.user!.id) {
    const commenterName = (comment?.user as {name?: string} | undefined)?.name?.trim() || 'Người thân'
    await createNotification({
      userId: memory.created_by,
      familyId: req.params.fid,
      type: 'comment',
      title: `${commenterName} vừa bình luận về "${memory.title}" 💬`,
      body: content.trim().slice(0, 200),
      data: { memory_id: req.params.mid },
    })
  }
  res.status(201).json({ success: true, data: { comment } })
})

// DELETE /v1/families/:fid/memories/:mid/comments/:cid — chính người bình luận, hoặc QUẢN TRỊ gia đình (gỡ bình luận không phù hợp).
// Trước đây luôn trả 200 "Đã xoá" kể cả khi không xoá được gì (người khác gọi / id không tồn tại).
router.delete('/:fid/memories/:mid/comments/:cid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const c = await queryOne<{ user_id: string }>('SELECT user_id FROM memory_comments WHERE id=? AND memory_id=? AND family_id=?', [req.params.cid, req.params.mid, req.params.fid])
  if (!c) { res.status(404).json({ success: false, error: 'Không tìm thấy bình luận' }); return }
  if (c.user_id !== req.user!.id && req.familyRole !== 'admin') {
    res.status(403).json({ success: false, error: 'Chỉ người viết hoặc quản trị gia đình mới xoá được bình luận' }); return
  }
  await query('DELETE FROM memory_comments WHERE id=? AND memory_id=? AND family_id=?', [req.params.cid, req.params.mid, req.params.fid])
  res.json({ success: true, data: { message: 'Đã xoá bình luận' } })
})

// POST /v1/families/:fid/memories/:mid/reaction — bấm lại CÙNG cảm xúc để bỏ (toggle),
// bấm cảm xúc khác để đổi. Mặc định 'heart' nếu không truyền.
router.post('/:fid/memories/:mid/reaction', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const reaction = (req.body as {reaction?: string}).reaction || 'heart'
  if (!['heart', 'smile', 'wow'].includes(reaction)) {
    res.status(400).json({ success: false, error: 'reaction không hợp lệ' }); return
  }
  const memory = await queryOne<{ created_by: string; title: string }>(
    'SELECT created_by, title FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid],
  )
  if (!memory) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }

  const existing = await queryOne<{ reaction: string }>(
    'SELECT reaction FROM memory_reactions WHERE memory_id=? AND user_id=?', [req.params.mid, req.user!.id],
  )
  let userReaction: string | null
  if (existing?.reaction === reaction) {
    await query('DELETE FROM memory_reactions WHERE memory_id=? AND user_id=?', [req.params.mid, req.user!.id])
    userReaction = null
  } else {
    await query(
      'INSERT INTO memory_reactions (memory_id, user_id, reaction) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE reaction=VALUES(reaction)',
      [req.params.mid, req.user!.id, reaction],
    )
    userReaction = reaction
    if (memory.created_by !== req.user!.id) {
      const reactor = await queryOne<{ name: string | null }>('SELECT name FROM users WHERE id=?', [req.user!.id])
      const reactorName = reactor?.name?.trim() || 'Người thân'
      await createNotification({
        userId: memory.created_by,
        familyId: req.params.fid,
        type: 'heart',
        title: `${reactorName} vừa thả cảm xúc cho "${memory.title}" ❤️`,
        data: { memory_id: req.params.mid },
      })
    }
  }
  const countRow = await queryOne<{ total: number }>('SELECT COUNT(*) AS total FROM memory_reactions WHERE memory_id=?', [req.params.mid])
  res.json({ success: true, data: { user_reaction: userReaction, reaction_count: countRow?.total ?? 0 } })
})

// PATCH /v1/families/:fid/memories/:mid { title?, description? } — sửa tiêu đề/mô tả (trước đây không có cách sửa
// sau khi tạo). Chỉ người tạo hoặc quản trị gia đình (cùng quy tắc xoá, F-016). :mid phải thuộc đúng :fid.
const MAX_MEMORY_DESCRIPTION = 5000
router.patch('/:fid/memories/:mid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const b = (req.body ?? {}) as { title?: unknown; description?: unknown }
  const sets: string[] = []
  const params: unknown[] = []
  if (b.title !== undefined) {
    const t = typeof b.title === 'string' ? b.title.trim() : ''
    if (!t || t.length > 200) { res.status(400).json({ success: false, error: 'Tiêu đề phải từ 1 đến 200 ký tự' }); return }
    sets.push('title=?'); params.push(t)
  }
  if (b.description !== undefined) {
    if (b.description !== null && (typeof b.description !== 'string' || b.description.length > MAX_MEMORY_DESCRIPTION)) {
      res.status(400).json({ success: false, error: `Mô tả tối đa ${MAX_MEMORY_DESCRIPTION} ký tự` }); return
    }
    sets.push('description=?'); params.push(typeof b.description === 'string' ? b.description.trim() || null : null)
  }
  if (sets.length === 0) { res.status(400).json({ success: false, error: 'Không có gì để cập nhật' }); return }

  const row = await queryOne<{ created_by: string }>('SELECT created_by FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid])
  if (!row) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }
  if (row.created_by !== req.user!.id && req.familyRole !== 'admin') {
    res.status(403).json({ success: false, error: 'Chỉ người tạo hoặc quản trị gia đình mới sửa được kỷ niệm' }); return
  }
  await query(`UPDATE memories SET ${sets.join(', ')} WHERE id=? AND family_id=?`, [...params, req.params.mid, req.params.fid])
  const memory = await _memoryRow(req.params.mid, req.params.fid)
  res.json({ success: true, data: { memory } })
})

// DELETE /v1/families/:fid/memories/:mid
// Xoá cả memory (không phải từng ảnh) trước đây KHÔNG trừ storage_used_bytes — bảng photos có
// ON DELETE CASCADE (xoá memory tự xoá theo photos ở tầng DB) nên hoàn toàn bỏ qua logic trừ dung
// lượng ở route DELETE .../photos/:pid. Dung lượng "rò rỉ" vĩnh viễn: xoá kỷ niệm cũ để giải phóng
// chỗ trống — thao tác tự nhiên nhất người dùng làm khi gần đầy quota — lại không giải phóng được
// gì cả. Phát hiện khi test biên quota qua API thật. Phải lấy tổng dung lượng ảnh TRƯỚC khi xoá.
router.delete('/:fid/memories/:mid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // Xác minh memory thuộc đúng family TRƯỚC khi lấy file/audio — ngăn xoá file của gia đình khác
  // bằng cách gửi mid của gia đình B qua fid của gia đình A (F-002).
  const memCheck = await queryOne<{ id: string; created_by: string; title: string }>('SELECT id, created_by, title FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid])
  if (!memCheck) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }
  // F-016: chỉ chủ kỷ niệm hoặc admin gia đình mới xoá được (cùng quy tắc với sửa kỷ niệm)
  const isOwner = memCheck.created_by === req.user!.id
  const isAdmin = req.familyRole === 'admin'
  if (!isOwner && !isAdmin) { res.status(403).json({ success: false, error: 'Chỉ người tạo hoặc quản trị gia đình mới xoá được kỷ niệm' }); return }

  const photos = await query<{ original_url: string; thumbnail_url: string }>(
    'SELECT original_url, thumbnail_url FROM photos WHERE memory_id=?', [req.params.mid]
  )
  const sizeRow = await queryOne<{ total: number }>(
    'SELECT COALESCE(SUM(file_size_bytes),0) AS total FROM photos WHERE memory_id=?', [req.params.mid]
  )
  // Ghi âm "Kể chuyện" cũng tính vào dung lượng và có file vật lý cần dọn (ADR-0010)
  const audios = await query<{ audio_url: string }>('SELECT audio_url FROM memory_audio WHERE memory_id=?', [req.params.mid])
  const audioSizeRow = await queryOne<{ total: number }>('SELECT COALESCE(SUM(file_size_bytes),0) AS total FROM memory_audio WHERE memory_id=?', [req.params.mid])
  const result = await query('DELETE FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid]) as unknown as { affectedRows: number }
  // Chỉ trừ quota và xoá file khi DELETE thực sự thành công (tránh race condition song song)
  if (result.affectedRows === 1) {
    const freed = Number(sizeRow?.total ?? 0) + Number(audioSizeRow?.total ?? 0)
    if (freed) {
      await query('UPDATE subscriptions SET storage_used_bytes=GREATEST(0,storage_used_bytes-?) WHERE family_id=?', [freed, req.params.fid])
    }
    for (const p of photos) {
      deleteLocalUploadFile(p.original_url)
      deleteLocalUploadFile(p.thumbnail_url)
    }
    for (const a of audios) deleteLocalUploadFile(a.audio_url)
    // Quản trị xoá kỷ niệm của NGƯỜI KHÁC → báo cho người tạo (không báo khi tự xoá). Không kèm memory_id vì kỷ niệm đã mất.
    if (!isOwner) {
      const actor = await queryOne<{ name: string | null }>('SELECT name FROM users WHERE id=?', [req.user!.id])
      await createNotification({
        userId: memCheck.created_by,
        familyId: req.params.fid,
        type: 'memory_deleted',
        title: `${actor?.name?.trim() || 'Quản trị gia đình'} đã xoá kỷ niệm "${String(memCheck.title).slice(0, 80)}"`,
        body: 'Kỷ niệm do bạn tạo đã được quản trị gia đình xoá.',
        data: {},
      })
    }
  }
  res.json({ success: true, data: { message: 'Đã xoá kỷ niệm' } })
})

// POST /v1/families/:fid/memories/:mid/photos
router.post('/:fid/memories/:mid/photos', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const { original_url, thumbnail_url, file_size_bytes, taken_at } = req.body as {
    original_url: string; thumbnail_url?: string; file_size_bytes?: number; taken_at?: string
  }
  if (!original_url) { res.status(400).json({ success: false, error: 'original_url là bắt buộc' }); return }
  // file_size_bytes âm trước đây lọt thẳng vào UPDATE storage_used_bytes=storage_used_bytes+? bên
  // dưới — vì cộng số âm, đây thực chất là TRỪ, nên client gửi 1 số âm đủ lớn có thể đẩy
  // storage_used_bytes xuống âm hàng chục tỷ, sau đó tải bao nhiêu ảnh thật cũng không bao giờ chạm
  // lại quota. Vô hiệu hoàn toàn mô hình thu phí theo dung lượng — nghiêm trọng hơn cả lỗ hổng quota
  // đã vá trước đó vì cho phép ĐIỀU KHIỂN trực tiếp bộ đếm, không chỉ bỏ qua kiểm tra. Phát hiện khi
  // test biên qua API thật (file_size_bytes=-9999999999 → storage_used_bytes thành -9994945103).
  if (file_size_bytes != null && (typeof file_size_bytes !== 'number' || file_size_bytes < 0)) {
    res.status(400).json({ success: false, error: 'file_size_bytes không hợp lệ' }); return
  }

  // :mid phải thuộc đúng :fid — chặn "chèn ảnh" vào memory của gia đình khác qua URL thủ công.
  const memory = await queryOne<{ id: string }>('SELECT id FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid])
  if (!memory) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }

  // Chặn upload khi vượt quota gói bằng 1 UPDATE atomic (điều kiện ngay trong WHERE, tính TRƯỚC khi
  // insert ảnh) thay vì SELECT-kiểm-tra-rồi-UPDATE-riêng như trước — cách cũ có khoảng hở race
  // condition: 2 request tải ảnh đồng thời có thể cùng đọc storage_used_bytes TRƯỚC khi request kia
  // commit UPDATE, cả hai cùng "thấy" còn đủ chỗ và cùng vượt qua kiểm tra dù gộp lại vượt quota.
  // Gộp check+cộng dồn thành 1 câu lệnh để MySQL tự khoá dòng khi UPDATE, loại bỏ cửa sổ race này.
  // Phát hiện (chưa chứng minh được overshoot cụ thể, nhưng xác nhận đúng là code cũ có TOCTOU) khi
  // test bắn 5 request tải ảnh đồng thời qua API thật.
  const size = file_size_bytes ?? 0
  if (size > 0) {
    const result = await query(
      'UPDATE subscriptions SET storage_used_bytes=storage_used_bytes+? WHERE family_id=? AND storage_used_bytes+? <= storage_limit_bytes',
      [size, req.params.fid, size]
    ) as unknown as { affectedRows: number }
    if (result.affectedRows === 0) {
      res.status(413).json({ success: false, error: 'Đã hết dung lượng lưu trữ. Vui lòng nâng cấp gói để tiếp tục tải ảnh lên.' })
      return
    }
  }

  const pid = uuid()
  await query(
    'INSERT INTO photos (id, memory_id, original_url, thumbnail_url, file_size_bytes, taken_at, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [pid, req.params.mid, original_url, thumbnail_url ?? original_url, file_size_bytes ?? 0, taken_at ?? null, req.user!.id]
  )
  // Cập nhật ảnh bìa nếu chưa có
  await query('UPDATE memories SET cover_photo_url=? WHERE id=? AND cover_photo_url IS NULL', [thumbnail_url ?? original_url, req.params.mid])
  const rawPhoto = await queryOne<Record<string, unknown>>(
    `SELECT p.*, u.id AS uploader_id, u.name AS uploader_name
     FROM photos p LEFT JOIN users u ON p.uploaded_by = u.id WHERE p.id=?`, [pid]
  )
  const photo = rawPhoto ? { ...rawPhoto, uploaded_by: { id: rawPhoto.uploader_id, name: rawPhoto.uploader_name } } : null
  res.status(201).json({ success: true, data: { photo } })
})

// DELETE /v1/families/:fid/memories/:mid/photos/:pid
router.delete('/:fid/memories/:mid/photos/:pid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  // Đối chiếu cả memory_id lẫn family_id (qua JOIN memories) — không chỉ id ảnh — để không xoá
  // được ảnh của memory/gia đình khác.
  const photo = await queryOne<{ file_size_bytes: number; thumbnail_url: string; original_url: string; uploaded_by: string | null; memory_created_by: string }>(
    `SELECT p.file_size_bytes, p.thumbnail_url, p.original_url, p.uploaded_by, m.created_by AS memory_created_by FROM photos p
     INNER JOIN memories m ON p.memory_id = m.id
     WHERE p.id=? AND p.memory_id=? AND m.family_id=?`,
    [req.params.pid, req.params.mid, req.params.fid]
  )
  if (!photo) { res.status(404).json({ success: false, error: 'Không tìm thấy ảnh' }); return }
  // TASK-055: xoá ảnh là vĩnh viễn → chỉ người tải ảnh, người tạo kỷ niệm hoặc quản trị gia đình (mọi thành viên vẫn THÊM ảnh được).
  if (photo.uploaded_by !== req.user!.id && photo.memory_created_by !== req.user!.id && req.familyRole !== 'admin') {
    res.status(403).json({ success: false, error: 'Chỉ người tải ảnh, người tạo kỷ niệm hoặc quản trị gia đình mới xoá được ảnh' }); return
  }
  await query('DELETE FROM photos WHERE id=?', [req.params.pid])
  if (photo.file_size_bytes) {
    await query('UPDATE subscriptions SET storage_used_bytes=GREATEST(0,storage_used_bytes-?) WHERE family_id=?', [photo.file_size_bytes, req.params.fid])
  }
  deleteLocalUploadFile(photo.original_url)
  deleteLocalUploadFile(photo.thumbnail_url)
  // Trước đây xoá đúng ảnh đang làm cover_photo_url thì memories.cover_photo_url vẫn trỏ tới ảnh đã
  // xoá — ảnh bìa vỡ vĩnh viễn dù thư viện vẫn còn ảnh khác. Phát hiện khi test xoá ảnh đầu tiên (là
  // cover) trong khi vẫn còn ảnh thứ 2 qua API thật — cover_photo_url không đổi. Tự chọn ảnh còn lại
  // mới nhất làm cover mới, hoặc NULL nếu hết ảnh.
  const memory = await queryOne<{ cover_photo_url: string | null }>('SELECT cover_photo_url FROM memories WHERE id=?', [req.params.mid])
  if (memory?.cover_photo_url === photo.thumbnail_url) {
    const nextCover = await queryOne<{ thumbnail_url: string }>(
      'SELECT thumbnail_url FROM photos WHERE memory_id=? ORDER BY created_at DESC LIMIT 1', [req.params.mid]
    )
    await query('UPDATE memories SET cover_photo_url=? WHERE id=?', [nextCover?.thumbnail_url ?? null, req.params.mid])
  }
  res.json({ success: true, data: { message: 'Đã xoá ảnh' } })
})

async function _memoryRow(mid: string, fid?: string) {
  return queryOne(
    `SELECT m.id, m.family_id, m.title, m.description, DATE_FORMAT(m.event_date,'%Y-%m-%d') AS event_date,
            m.location, m.cover_photo_url, m.created_by, m.created_at, m.updated_at,
            m.visibility_scope, m.family_group_id, m.event_id, f.name AS family_name,
            ce.title AS event_title,
            u.id AS creator_id, u.name AS creator_name
     FROM memories m LEFT JOIN users u ON m.created_by=u.id LEFT JOIN families f ON m.family_id=f.id
     LEFT JOIN calendar_events ce ON m.event_id = ce.id
     WHERE m.id=?${fid ? ' AND m.family_id=?' : ''}`,
    fid ? [mid, fid] : [mid],
  )
}

// ── Kể chuyện: ghi âm gắn vào kỷ niệm (ADR-0010, giai đoạn 3) ─────────────────────────────────────────
const audioLimiter = rateLimit({ windowMs: 10 * 60_000, max: 30, message: 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.' })
const MAX_TRANSCRIPT_CHARS = 20_000

// POST /v1/families/:fid/memories/:mid/audio { audio_url, duration_sec, file_size_bytes, transcript? }
// File đã được PUT lên /v1/upload/:file (presigned, đuôi .webm/.m4a/.ogg). Mọi thành viên (kể cả ông bà) thêm được.
router.post('/:fid/memories/:mid/audio', requireAuth, requireFamilyMember, audioLimiter, async (req: Request, res: Response): Promise<void> => {
  const b = req.body as { audio_url?: unknown; duration_sec?: unknown; file_size_bytes?: unknown; transcript?: unknown }
  const url = typeof b.audio_url === 'string' ? b.audio_url : ''
  // Chỉ nhận file NẰM TRÊN máy chủ này (/static/…): không cho gắn URL ngoài vào <audio> của cả nhà (theo dõi/quấy rối).
  if (!url || url.length > 500 || !url.startsWith(`${BASE_URL}/static/`) || !AUDIO_EXTENSIONS.has(path.extname(url).toLowerCase())) {
    res.status(400).json({ success: false, error: 'audio_url không hợp lệ' }); return
  }
  if (!Number.isInteger(b.duration_sec) || (b.duration_sec as number) < 1 || (b.duration_sec as number) > MAX_AUDIO_SECONDS) {
    res.status(400).json({ success: false, error: `Độ dài ghi âm không hợp lệ (1–${MAX_AUDIO_SECONDS} giây)` }); return
  }
  if (!Number.isInteger(b.file_size_bytes) || (b.file_size_bytes as number) < 0 || (b.file_size_bytes as number) > MAX_UPLOAD_BYTES) {
    res.status(400).json({ success: false, error: 'file_size_bytes không hợp lệ' }); return
  }
  if (b.transcript !== undefined && b.transcript !== null && (typeof b.transcript !== 'string' || b.transcript.length > MAX_TRANSCRIPT_CHARS)) {
    res.status(400).json({ success: false, error: 'Văn bản quá dài hoặc không hợp lệ' }); return
  }
  const duration = b.duration_sec as number
  const size = b.file_size_bytes as number
  const transcript = typeof b.transcript === 'string' ? b.transcript.trim() || null : null

  const memory = await queryOne<{ id: string }>('SELECT id FROM memories WHERE id=? AND family_id=?', [req.params.mid, req.params.fid])
  if (!memory) { res.status(404).json({ success: false, error: 'Không tìm thấy kỷ niệm' }); return }

  // Cùng cơ chế quota atomic với ảnh: kiểm tra + cộng dồn trong MỘT câu UPDATE (không race)
  if (size > 0) {
    const result = await query(
      'UPDATE subscriptions SET storage_used_bytes=storage_used_bytes+? WHERE family_id=? AND storage_used_bytes+? <= storage_limit_bytes',
      [size, req.params.fid, size]
    ) as unknown as { affectedRows: number }
    if (result.affectedRows === 0) {
      res.status(413).json({ success: false, error: 'Đã hết dung lượng lưu trữ. Vui lòng nâng cấp gói để lưu thêm.' }); return
    }
  }

  // Không có AI chép lời: bản ghi chỉ có chữ khi trình duyệt tự nhận dạng ('browser') hoặc người dùng tự nhập/sửa ('manual').
  const transcriptStatus = 'none'
  const transcriptSource = transcript ? 'browser' : 'none'

  const aid = uuid()
  await query(
    'INSERT INTO memory_audio (id, memory_id, family_id, audio_url, duration_sec, file_size_bytes, transcript, created_by, transcript_source, transcript_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [aid, req.params.mid, req.params.fid, url, duration, size, transcript, req.user!.id, transcriptSource, transcriptStatus]
  )
  res.status(201).json({ success: true, data: { audio: { id: aid, audio_url: url, duration_sec: duration, file_size_bytes: size, transcript, transcript_source: transcriptSource, transcript_status: transcriptStatus } } })
})

// PATCH /v1/families/:fid/memories/:mid/audio/:aid { transcript } — sửa văn bản (nhận dạng giọng nói có thể sai, nhất là giọng địa phương).
// Người ghi âm, hoặc con cháu (không phải ông bà khác) trong gia đình đều sửa được.
router.patch('/:fid/memories/:mid/audio/:aid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const t = (req.body as { transcript?: unknown })?.transcript
  if (typeof t !== 'string' || t.length > MAX_TRANSCRIPT_CHARS) { res.status(400).json({ success: false, error: 'Văn bản quá dài hoặc không hợp lệ' }); return }
  const row = await queryOne<{ created_by: string }>('SELECT created_by FROM memory_audio WHERE id=? AND memory_id=? AND family_id=?', [req.params.aid, req.params.mid, req.params.fid])
  if (!row) { res.status(404).json({ success: false, error: 'Không tìm thấy bản ghi âm' }); return }
  if (row.created_by !== req.user!.id && req.familyRole === 'elder') {
    res.status(403).json({ success: false, error: 'Bạn không có quyền sửa văn bản này' }); return
  }
  // Người dùng sửa tay → 'manual' (AI không bao giờ ghi đè); xoá hết chữ → quay về 'none' để có thể tạo lại.
  const clean = t.trim() || null
  await query(
    "UPDATE memory_audio SET transcript=?, transcript_source=?, transcript_status=IF(transcript_status='pending', 'pending', 'none'), transcript_error=NULL WHERE id=?",
    [clean, clean ? 'manual' : 'none', req.params.aid])
  res.json({ success: true, data: { transcript: clean } })
})

// DELETE /v1/families/:fid/memories/:mid/audio/:aid — người ghi âm hoặc admin gia đình. Giải phóng dung lượng + xoá file.
router.delete('/:fid/memories/:mid/audio/:aid', requireAuth, requireFamilyMember, async (req: Request, res: Response): Promise<void> => {
  const row = await queryOne<{ created_by: string; audio_url: string; file_size_bytes: number }>(
    'SELECT created_by, audio_url, file_size_bytes FROM memory_audio WHERE id=? AND memory_id=? AND family_id=?', [req.params.aid, req.params.mid, req.params.fid])
  if (!row) { res.status(404).json({ success: false, error: 'Không tìm thấy bản ghi âm' }); return }
  if (row.created_by !== req.user!.id && req.familyRole !== 'admin') {
    res.status(403).json({ success: false, error: 'Chỉ người ghi âm hoặc quản trị gia đình mới xoá được' }); return
  }
  await query('DELETE FROM memory_audio WHERE id=?', [req.params.aid])
  const size = Number(row.file_size_bytes ?? 0)
  if (size > 0) await query('UPDATE subscriptions SET storage_used_bytes=GREATEST(0,storage_used_bytes-?) WHERE family_id=?', [size, req.params.fid])
  deleteLocalUploadFile(row.audio_url)
  res.json({ success: true, data: { message: 'Đã xoá bản ghi âm' } })
})

// ── Upload presigned ── (mount at /v1/upload/presigned)
export const uploadPresignedRouter = Router()

// Chỉ chấp nhận đuôi file ảnh raster thật (client luôn nén lại thành JPEG trước khi upload — xem
// web/src/services/uploadService.ts). Trước đây nhận bất kỳ đuôi nào từ file_name, kể cả .svg — SVG
// có thể chứa <script>/onload, được lưu và phục vụ lại qua express.static với Content-Type
// image/svg+xml đúng như khai báo, browser thực thi script khi mở link trực tiếp (stored XSS).
// Phát hiện khi thử PUT 1 file .svg chứa <script> qua API thật, xác nhận server lưu & trả về y
// nguyên với Content-Type image/svg+xml.
// Thêm đuôi ghi âm (.webm/.m4a/.ogg) cho "Kể chuyện" (ADR-0010) — danh sách trong config/uploadTypes.ts.
const ALLOWED_UPLOAD_EXTENSIONS = new Set([...IMAGE_EXTENSIONS, ...AUDIO_EXTENSIONS])

uploadPresignedRouter.post('/presigned', requireAuth, presignedLimiter, async (req: Request, res: Response): Promise<void> => {
  const { file_name } = req.body as { file_name?: string }
  const requestedExt = path.extname(file_name || 'file.jpg').toLowerCase()
  const ext      = ALLOWED_UPLOAD_EXTENSIONS.has(requestedExt) ? requestedExt : '.jpg'
  const fileId   = uuid()
  const fileName = `${fileId}${ext}`
  const uploadUrl = `${BASE_URL}/v1/upload/${fileName}`
  const publicUrl = `${BASE_URL}/static/${fileName}`

  await query(
    'INSERT INTO upload_tokens (id, file_name, public_url, created_by, expires_at) VALUES (?, ?, ?, ?, ?)',
    [fileId, fileName, publicUrl, req.user!.id, new Date(Date.now() + 15 * 60_000)]
  )
  res.json({ success: true, data: { upload_url: uploadUrl, file_key: fileName, public_url: publicUrl, expires_in_seconds: 900 } })
})

export default router
