import { v4 as uuid } from 'uuid'
import { query } from '../config/db'
import { pushToUsers } from '../services/webPush'

export type NotificationType =
  | 'greeting' | 'heart' | 'memory' | 'comment' | 'subscription_expired'
  // Quản trị gia đình xoá kỷ niệm do người khác tạo (TASK-053)
  | 'memory_deleted'
  // Vòng chăm sóc (ADR-0010): chỉ gửi cho CON CHÁU, ông bà không bao giờ nhận (Rule/05)
  | 'medication_taken' | 'medication_missed' | 'inactive_elder'
  // Trợ lý hỏi–đáp (ADR-0010 GĐ3B): ông bà hỏi về dấu hiệu nguy hiểm / chủ động nhắn con cháu
  | 'assistant_alert' | 'assistant_question'
  // Bản tin tuần cho con cháu (docs/project/ai-integration-plan.md mục 5)
  | 'weekly_digest'
  // Cây dòng họ (ADR-0016, TASK-042): yêu cầu nhận nút trên cây + kết quả duyệt
  | 'tree_claim'
  // Nhắc trước ngày đặc biệt (calendar_events.remind_days_before) — services/eventReminders.ts
  | 'event_reminder'

interface CreateNotificationParams {
  userId: string
  familyId: string
  type: NotificationType
  title: string
  body?: string | null
  data?: Record<string, unknown>
  /**
   * Gộp thông báo khi người này nhắn dồn dập (trò chuyện): nếu còn một thông báo CHƯA ĐỌC cùng loại từ cùng
   * người gửi trong `windowMinutes` phút thì cập nhật chính dòng đó (nội dung mới nhất, đẩy lên đầu) thay vì thêm dòng mới.
   * Vẫn gửi push cho tin mới.
   */
  collapse?: { senderId: string; windowMinutes: number }
}

// Cấp độ ưu tiên push theo loại thông báo — tránh 'call_me' bị thay thế bởi thông báo sau (F-006)
function pushOptionsForType(type: NotificationType, data?: Record<string, unknown>): { tag: string; renotify: boolean; requireInteraction: boolean; urgency: 'normal' | 'high' } {
  const elderId = typeof data?.elder_id === 'string' ? data.elder_id : undefined
  const base = elderId ? `elder-${elderId}` : 'care'
  if (data?.health_status === 'call_me' || type === 'assistant_alert') {
    return { tag: `${base}-urgent`, renotify: true, requireInteraction: true, urgency: 'high' }
  }
  if (type === 'inactive_elder' || type === 'medication_missed') {
    return { tag: `${base}-${type}`, renotify: true, requireInteraction: false, urgency: 'high' }
  }
  return { tag: `${base}-${type}`, renotify: false, requireInteraction: false, urgency: 'normal' }
}

/**
 * Ghi 1 thông báo vào bảng `notifications` cho Trung tâm thông báo trong app
 * (Giai đoạn B, mục 5 — docs/project/ui-ux-upgrade-plan.md). Không throw khi lỗi
 * — ghi thông báo là phụ, không được làm hỏng thao tác chính (gửi lời chúc/tạo
 * kỷ niệm) nếu bảng notifications có sự cố.
 */
export async function createNotification(params: CreateNotificationParams): Promise<void> {
  try {
    let merged = false
    if (params.collapse) {
      const existing = await query<{ id: string }>(
        `SELECT id FROM notifications
         WHERE user_id=? AND type=? AND is_read=0
           AND created_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
           AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.sender_id')) = ?
         ORDER BY created_at DESC LIMIT 1`,
        [params.userId, params.type, params.collapse.windowMinutes, params.collapse.senderId],
      )
      if (existing[0]) {
        await query(
          'UPDATE notifications SET title=?, body=?, data=?, created_at=NOW() WHERE id=?',
          [params.title, params.body ?? null, params.data ? JSON.stringify(params.data) : null, existing[0].id],
        )
        merged = true
      }
    }
    if (!merged) {
      await query(
        'INSERT INTO notifications (id, user_id, family_id, type, title, body, data) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          uuid(),
          params.userId,
          params.familyId,
          params.type,
          params.title,
          params.body ?? null,
          params.data ? JSON.stringify(params.data) : null,
        ],
      )
    }
    const pushOpts = pushOptionsForType(params.type, params.data)
    void pushToUsers([params.userId], { title: params.title, body: params.body, ...pushOpts })
  } catch {
    // Cố ý nuốt lỗi — xem docstring.
  }
}

/**
 * Báo cho MỌI thành viên khác trong gia đình (trừ `excludeUserId` — thường là người
 * vừa thực hiện hành động). Dùng cho sự kiện cả nhà cùng quan tâm (kỷ niệm mới) —
 * KHÔNG dùng cho thanh toán/dung lượng (Ông bà không bao giờ được thấy, xem
 * Rule/05-ux-ong-ba.md).
 */
export async function notifyOtherFamilyMembers(params: {
  familyId: string
  excludeUserId: string
  /** true = chỉ con cháu (family role admin/member VÀ users.role<>'elder'): thông báo chăm sóc không được tới ông bà. */
  caregiversOnly?: boolean
  type: NotificationType
  title: string
  body?: string | null
  data?: Record<string, unknown>
}): Promise<number> {
  const members = await query<{ user_id: string }>(
    params.caregiversOnly
      ? `SELECT fm.user_id FROM family_members fm INNER JOIN users u ON u.id = fm.user_id
         WHERE fm.family_id=? AND fm.user_id<>? AND fm.role IN ('admin','member') AND u.role<>'elder'`
      : 'SELECT user_id FROM family_members WHERE family_id=? AND user_id<>?',
    [params.familyId, params.excludeUserId],
  )
  if (members.length === 0) return 0

  // 1 câu INSERT nhiều dòng thay vì N câu INSERT riêng (trước đây Promise.all gọi
  // createNotification cho từng thành viên = N round-trip DB) — hàm này chạy trên các
  // đường ghi nóng nhất (mỗi kỷ niệm/bình luận/cảm xúc/lời chúc mới), gộp lại giảm tải
  // đáng kể dù N bị chặn nhỏ (PLAN_META.maxMembers tối đa 12).
  const dataJson = params.data ? JSON.stringify(params.data) : null
  const values: unknown[] = []
  const placeholders = members
    .map(m => {
      values.push(uuid(), m.user_id, params.familyId, params.type, params.title, params.body ?? null, dataJson)
      return '(?, ?, ?, ?, ?, ?, ?)'
    })
    .join(', ')

  try {
    await query(
      `INSERT INTO notifications (id, user_id, family_id, type, title, body, data) VALUES ${placeholders}`,
      values,
    )
    const pushOpts = pushOptionsForType(params.type, params.data)
    void pushToUsers(members.map(m => m.user_id), { title: params.title, body: params.body, ...pushOpts })
  } catch {
    // Cố ý nuốt lỗi — xem docstring createNotification ở trên: ghi thông báo là phụ,
    // không được làm hỏng thao tác chính (gửi lời chúc/tạo kỷ niệm).
    return 0
  }
  return members.length
}
