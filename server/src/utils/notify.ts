import { v4 as uuid } from 'uuid'
import { query } from '../config/db'

export type NotificationType = 'greeting' | 'heart' | 'memory' | 'comment' | 'subscription_expired'

interface CreateNotificationParams {
  userId: string
  familyId: string
  type: NotificationType
  title: string
  body?: string | null
  data?: Record<string, unknown>
}

/**
 * Ghi 1 thông báo vào bảng `notifications` cho Trung tâm thông báo trong app
 * (Giai đoạn B, mục 5 — docs/project/ui-ux-upgrade-plan.md). Không throw khi lỗi
 * — ghi thông báo là phụ, không được làm hỏng thao tác chính (gửi lời chúc/tạo
 * kỷ niệm) nếu bảng notifications có sự cố.
 */
export async function createNotification(params: CreateNotificationParams): Promise<void> {
  try {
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
  type: NotificationType
  title: string
  body?: string | null
  data?: Record<string, unknown>
}): Promise<void> {
  const members = await query<{ user_id: string }>(
    'SELECT user_id FROM family_members WHERE family_id=? AND user_id<>?',
    [params.familyId, params.excludeUserId],
  )
  await Promise.all(
    members.map(m =>
      createNotification({
        userId: m.user_id,
        familyId: params.familyId,
        type: params.type,
        title: params.title,
        body: params.body,
        data: params.data,
      }),
    ),
  )
}
