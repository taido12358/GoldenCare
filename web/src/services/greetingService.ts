import api from './api'
import type { UserRole } from './authService'

export interface GreetingTemplate { id: number; occasion: string; style: 'formal' | 'warm' | 'humorous' | 'poetry'; content: string }
export type ReactionType = 'heart' | 'smile' | 'thanks'
export type GreetingDraftStyle = 'warm' | 'formal' | 'humorous' | 'poetry'
/** Cách xưng hô của người viết với người nhận (AI cần để xưng hô đúng văn hoá Việt). */
export type GreetingDraftRelation = 'to_grandparent' | 'to_parent' | 'to_child' | 'to_sibling' | 'other'

export interface Greeting {
  id: string; sender: { id: string; name: string; avatar_url: string | null }
  content: string; photo_url: string | null; occasion: string | null
  read_at: string | null; reaction: ReactionType | null; created_at: string
  family_name?: string | null
  event_id?: string | null
}

/** Lời chúc có cả sender lẫn receiver — dùng khi hiển thị theo sự kiện ở EventDetailPage. */
export interface LinkedGreeting {
  id: string; occasion: string | null; content: string; photo_url: string | null
  reaction: ReactionType | null; read_at: string | null; created_at: string; event_id?: string | null
  sender: { id: string; name: string; avatar_url: string | null }
  receiver: { id: string; name: string; avatar_url: string | null }
}

export interface SentGreeting {
  id: string; receiver: { id: string; name: string; avatar_url: string | null; role: UserRole }
  content: string; photo_url: string | null; occasion: string | null
  read_at: string | null; reaction: ReactionType | null; created_at: string
  family_name?: string | null
}

/** Lời chúc 2 chiều giữa người xem và 1 thành viên khác — dùng cho trang Hồ sơ thành viên. */
export interface MutualGreeting {
  id: string; sender_id: string; receiver_id: string
  sender: { id: string; name: string; avatar_url: string | null }
  receiver: { id: string; name: string; avatar_url: string | null }
  content: string; photo_url: string | null; occasion: string | null
  read_at: string | null; reaction: ReactionType | null; created_at: string
}

/** Một trò chuyện 1-1 trong danh sách: người kia + tin cuối + số tin chưa đọc. */
export interface ConversationItem {
  id: string; name: string | null; avatar_url: string | null; role: string | null; family_role: string
  last_content: string | null; last_photo: string | null; last_at: string | null; last_sender_id: string | null
  unread: number
}
/** Mục "Cả nhà" (tin gửi chung) ở đầu danh sách. */
export interface FamilyThreadSummary { last_content: string | null; last_at: string | null; last_sender_id: string | null; unread: number }
/** Một tin trong luồng "Cả nhà" (mỗi lần gửi chung = một tin). */
export interface FamilyThreadMessage {
  id: string; batch_id: string; occasion: string | null; content: string; photo_url: string | null
  reaction: ReactionType | null; read_at: string | null; created_at: string; sender_id: string
  sender: { id: string; name: string; avatar_url: string | null }; is_mine: boolean
}
export interface ThreadCursor { limit?: number; before_id?: string; after_id?: string }

export const greetingService = {
  getConversations: (fid: string) =>
    api.get<{ success: boolean; data: { conversations: ConversationItem[]; family_thread: FamilyThreadSummary } }>(`/families/${fid}/conversations`),

  /** Tin 1-1 với một thành viên, mới → cũ; `before_id` kéo thêm tin cũ, `after_id` lấy tin mới (làm mới định kỳ). */
  getThread: (fid: string, userId: string, params: ThreadCursor = {}) =>
    api.get<{ success: boolean; data: { greetings: MutualGreeting[] } }>(`/families/${fid}/members/${userId}/greetings`, { params }),

  markThreadRead: (fid: string, userId: string) =>
    api.post<{ success: boolean; data: { marked: number } }>(`/families/${fid}/members/${userId}/greetings/read`),

  /** Gửi MỘT lời cho cả nhà (mỗi người nhận một bản, chung batch). */
  broadcast: (fid: string, data: { content: string; occasion?: string | null; photo_url?: string | null }) =>
    api.post<{ success: boolean; data: { batch_id: string; sent: number; id: string } }>(`/families/${fid}/greetings/broadcast`, data),

  getFamilyThread: (fid: string, params: ThreadCursor = {}) =>
    api.get<{ success: boolean; data: { greetings: FamilyThreadMessage[] } }>(`/families/${fid}/greetings/family-thread`, { params }),

  markFamilyThreadRead: (fid: string) =>
    api.post<{ success: boolean; data: { marked: number } }>(`/families/${fid}/greetings/family-thread/read`),

  getCalendarDots: (start: string, end: string) =>
    api.get<{ success: boolean; data: { dots: Record<string, { sent: number; received: number }> } }>('/greetings/calendar-dots', { params: { start, end } }),

  getTemplates: (occasion?: string, style?: string) =>
    api.get<{ success: boolean; data: { templates: GreetingTemplate[] } }>('/greetings/templates', { params: { occasion, style } }),

  /** AI soạn tối đa 3 bản NHÁP lời chúc (không tự gửi). Cần AI bật cho hệ thống + gia đình. */
  draftGreeting: (fid: string, data: { receiver_id?: string; occasion?: string; style: GreetingDraftStyle; relation: GreetingDraftRelation; event_id?: string }) =>
    api.post<{ success: boolean; data: { drafts: string[] } }>(`/families/${fid}/greetings/draft`, data, { timeout: 45_000 }),

  sendGreeting: (fid: string, data: { receiver_id: string; content: string; template_id?: number; occasion?: string; photo_url?: string | null; event_id?: string | null }) =>
    api.post<{ success: boolean; data: { greeting: Greeting } }>(`/families/${fid}/greetings`, data),

  /** Tất cả lời chúc gắn với 1 sự kiện lịch — dùng ở EventDetailPage (P0 #8 + P1 #14). */
  getGreetingsByEvent: (fid: string, eventId: string) =>
    api.get<{ success: boolean; data: { greetings: LinkedGreeting[] } }>(`/families/${fid}/greetings/by-event/${eventId}`),

  getReceivedGreetings: (page = 1, limit = 20) =>
    api.get<{ success: boolean; data: { greetings: Greeting[] } }>('/greetings/received', { params: { page, limit } }),

  getSentGreetings: (page = 1, limit = 20) =>
    api.get<{ success: boolean; data: { greetings: SentGreeting[] } }>('/greetings/sent', { params: { page, limit } }),

  react: (gid: string, reaction: ReactionType) =>
    api.put<{ success: boolean }>(`/greetings/${gid}/react`, { reaction }),

  getMutualGreetings: (fid: string, userId: string, limit = 20) =>
    api.get<{ success: boolean; data: { greetings: MutualGreeting[] } }>(`/families/${fid}/members/${userId}/greetings`, { params: { limit } }),

  markAllRead: () =>
    api.post<{ success: boolean }>('/greetings/mark-all-read'),
}
