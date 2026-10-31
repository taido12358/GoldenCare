import api from './api'

export interface Memory {
  id: string; title: string; event_date: string; cover_photo_url: string; photo_count: number; created_by: { id: string; name: string }
  comment_count: number
  reaction_count: number
  user_reaction: 'heart' | 'smile' | 'wow' | null
  /** Gia đình nhỏ đã tạo — có thể khác :fid đang xem nếu visibility_scope='group' (nội dung chung dòng họ, ADR-0011). */
  family_id?: string
  /** Tên nhánh đã tạo (ADR-0013) — dùng để gắn badge khi khác nhánh đang xem. */
  family_name?: string | null
  /** 'group' = hiển thị cho mọi nhánh cùng dòng họ. Mặc định 'family' (chỉ riêng nhánh này). */
  visibility_scope?: 'family' | 'group'
  /** Sự kiện lịch đã gắn kết — null nếu kỷ niệm độc lập. */
  event_id?: string | null
  /** Tên sự kiện lịch đã gắn — hiển thị chip trên card kỷ niệm. */
  event_title?: string | null
}
export interface Photo { id: string; original_url: string; thumbnail_url: string; file_size_bytes: number; taken_at: string | null; uploaded_by: { id: string; name: string } }
/** Bản ghi âm "Kể chuyện" gắn vào kỷ niệm (ADR-0010). transcript do máy nhận dạng, có thể sai — cho sửa tay. */
export type TranscriptSource = 'none' | 'browser' | 'ai' | 'manual'
export type TranscriptStatus = 'none' | 'pending' | 'done' | 'failed'
export interface MemoryAudio {
  id: string; audio_url: string; duration_sec: number; file_size_bytes: number; transcript: string | null
  /** Nguồn văn bản: trình duyệt nhận dạng / AI (OpenRouter) / người dùng sửa tay. AI không bao giờ ghi đè 'manual'. */
  transcript_source?: TranscriptSource
  transcript_status?: TranscriptStatus
  transcript_error?: string | null
  created_at: string; created_by: { id: string; name: string | null }
}
export interface MemoryDetail extends Memory {
  description: string | null
  photos: Photo[]
  audio: MemoryAudio[]
  comment_count: number
  reaction_count: number
  user_reaction: 'heart' | 'smile' | 'wow' | null
}

export interface MemoryComment {
  id: string
  content: string
  created_at: string
  user: { id: string; name: string; avatar_url: string | null }
}

export type MemorySort = 'newest' | 'oldest'

/** Kỷ niệm cùng ngày-tháng ở 1 năm trước ("Ngày này năm xưa"). */
export interface OnThisDayMemory extends Memory { years_ago: number }

export interface FamilyPhoto { id: string; memory_id: string; original_url: string; thumbnail_url: string; date: string | null; memory_title: string }

/** Kỷ niệm trong khoảng ngày kèm ảnh nhỏ — để Lịch hiện ảnh thật trên từng ngày. */
export interface RangeMemory {
  id: string; title: string; event_date: string; cover_photo_url: string | null; photo_count: number
  family_id?: string; visibility_scope?: 'family' | 'group'; thumbnails: string[]
}

export const memoryService = {
  getMemoriesByRange: (fid: string, from: string, to: string) =>
    api.get<{ success: boolean; data: { memories: RangeMemory[] } }>(`/families/${fid}/memories/by-range`, { params: { from, to } }),

  /** Ảnh phẳng của cả nhà (mới → cũ), phân trang — trang Ảnh và bộ chọn ảnh bìa. */
  getPhotos: (fid: string, params: { page?: number; limit?: number; from?: string; to?: string; sort?: MemorySort } = {}) =>
    api.get<{ success: boolean; data: { photos: FamilyPhoto[]; pagination: { page: number; limit: number; has_more: boolean } } }>(
      `/families/${fid}/photos`, { params }),

  getMemories: (fid: string, page = 1, limit = 20, month?: string, sort: MemorySort = 'newest', personId?: string, uploadedBy?: string) =>
    api.get<{ success: boolean; data: { memories: Memory[]; pagination: { page: number; limit: number; total: number } } }>(
      `/families/${fid}/memories`, { params: { page, limit, month, sort, person_id: personId, uploaded_by: uploadedBy } }),

  /** Kỷ niệm do 1 thành viên cụ thể đăng — dùng cho trang Hồ sơ thành viên. */
  getMemoriesByUploader: (fid: string, uploaderId: string, limit = 12) =>
    api.get<{ success: boolean; data: { memories: Memory[]; pagination: { page: number; limit: number; total: number } } }>(
      `/families/${fid}/memories`, { params: { limit, uploaded_by: uploaderId } }),

  /** Kỷ niệm gắn với 1 sự kiện lịch cụ thể — dùng ở EventDetailPage. */
  getMemoriesByEvent: (fid: string, eventId: string) =>
    api.get<{ success: boolean; data: { memories: Memory[]; pagination: { page: number; limit: number; total: number } } }>(
      `/families/${fid}/memories`, { params: { event_id: eventId, limit: 20 } }),

  createMemory: (fid: string, data: { title: string; event_date: string; description?: string; visibility_scope?: 'family' | 'group'; event_id?: string }) =>
    api.post<{ success: boolean; data: { memory: Memory } }>(`/families/${fid}/memories`, data),

  /** Số lượng kỷ niệm theo từng ngày trong khoảng — dùng để vẽ dot trên ô lịch. */
  getCalendarDots: (fid: string, start: string, end: string) =>
    api.get<{ success: boolean; data: { dots: Record<string, number> } }>(`/families/${fid}/memories/calendar-dots`, { params: { start, end } }),

  /** Sửa tiêu đề/mô tả (người tạo hoặc quản trị gia đình). Truyền description=null để xoá mô tả. */
  updateMemory: (fid: string, mid: string, data: { title?: string; description?: string | null }) =>
    api.patch<{ success: boolean; data: { memory: Memory } }>(`/families/${fid}/memories/${mid}`, data),

  /** AI gợi ý tiêu đề + mô tả từ ảnh của kỷ niệm. Chỉ là gợi ý — không tự lưu. */
  suggestFromPhotos: (fid: string, mid: string) =>
    api.post<{ success: boolean; data: { title: string; description: string; cached: boolean } }>(`/families/${fid}/memories/${mid}/ai/suggest`, {}, { timeout: 60_000 }),

  getDetail: (fid: string, mid: string) =>
    api.get<{ success: boolean; data: { memory: MemoryDetail } }>(`/families/${fid}/memories/${mid}`),

  getPresignedUrl: (data: { family_id?: string; file_name: string; file_size_bytes: number; content_type: string }) =>
    api.post<{ success: boolean; data: { upload_url: string; file_key: string; public_url: string; expires_in_seconds: number } }>('/upload/presigned', data),

  savePhotoMetadata: (fid: string, mid: string, data: { original_url: string; thumbnail_url: string; file_size_bytes: number; taken_at?: string }) =>
    api.post<{ success: boolean; data: { photo: Photo } }>(`/families/${fid}/memories/${mid}/photos`, data),

  addAudio: (fid: string, mid: string, data: { audio_url: string; duration_sec: number; file_size_bytes: number; transcript?: string }) =>
    api.post<{ success: boolean; data: { audio: Omit<MemoryAudio, 'created_at' | 'created_by'> } }>(`/families/${fid}/memories/${mid}/audio`, data),

  updateAudioTranscript: (fid: string, mid: string, aid: string, transcript: string) =>
    api.patch<{ success: boolean; data: { transcript: string | null } }>(`/families/${fid}/memories/${mid}/audio/${aid}`, { transcript }),


  deleteAudio: (fid: string, mid: string, aid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/memories/${mid}/audio/${aid}`),

  deletePhoto: (fid: string, mid: string, pid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/memories/${mid}/photos/${pid}`),

  deleteMemory: (fid: string, mid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/memories/${mid}`),

  /** Kỷ niệm cùng ngày-tháng hôm nay ở các năm trước — dùng cho thẻ "Ngày này năm xưa". */
  getOnThisDay: (fid: string) =>
    api.get<{ success: boolean; data: { memories: OnThisDayMemory[] } }>(`/families/${fid}/memories/on-this-day`),

  getComments: (fid: string, mid: string) =>
    api.get<{ success: boolean; data: { comments: MemoryComment[] } }>(`/families/${fid}/memories/${mid}/comments`),

  addComment: (fid: string, mid: string, content: string) =>
    api.post<{ success: boolean; data: { comment: MemoryComment } }>(`/families/${fid}/memories/${mid}/comments`, { content }),

  deleteComment: (fid: string, mid: string, cid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/memories/${mid}/comments/${cid}`),

  /** Bấm lại CÙNG cảm xúc để bỏ (toggle) — server tự xử lý, trả về trạng thái mới nhất. */
  toggleReaction: (fid: string, mid: string, reaction: 'heart' | 'smile' | 'wow' = 'heart') =>
    api.post<{ success: boolean; data: { user_reaction: string | null; reaction_count: number } }>(
      `/families/${fid}/memories/${mid}/reaction`, { reaction }),
}
