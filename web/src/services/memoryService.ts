import api from './api'

export interface Memory { id: string; title: string; event_date: string; cover_photo_url: string; photo_count: number; created_by: { id: string; name: string } }
export interface Photo { id: string; original_url: string; thumbnail_url: string; file_size_bytes: number; taken_at: string | null; uploaded_by: { id: string; name: string } }
export interface MemoryDetail extends Memory { description: string | null; photos: Photo[] }

export type MemorySort = 'newest' | 'oldest'

/** Kỷ niệm cùng ngày-tháng ở 1 năm trước ("Ngày này năm xưa"). */
export interface OnThisDayMemory extends Memory { years_ago: number }

export const memoryService = {
  getMemories: (fid: string, page = 1, limit = 20, month?: string, sort: MemorySort = 'newest') =>
    api.get<{ success: boolean; data: { memories: Memory[]; pagination: { page: number; limit: number; total: number } } }>(
      `/families/${fid}/memories`, { params: { page, limit, month, sort } }),

  createMemory: (fid: string, data: { title: string; event_date: string; description?: string }) =>
    api.post<{ success: boolean; data: { memory: Memory } }>(`/families/${fid}/memories`, data),

  getDetail: (fid: string, mid: string) =>
    api.get<{ success: boolean; data: { memory: MemoryDetail } }>(`/families/${fid}/memories/${mid}`),

  getPresignedUrl: (data: { family_id: string; file_name: string; file_size_bytes: number; content_type: string }) =>
    api.post<{ success: boolean; data: { upload_url: string; file_key: string; public_url: string; expires_in_seconds: number } }>('/upload/presigned', data),

  savePhotoMetadata: (fid: string, mid: string, data: { original_url: string; thumbnail_url: string; file_size_bytes: number; taken_at?: string }) =>
    api.post<{ success: boolean; data: { photo: Photo } }>(`/families/${fid}/memories/${mid}/photos`, data),

  deletePhoto: (fid: string, mid: string, pid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/memories/${mid}/photos/${pid}`),

  deleteMemory: (fid: string, mid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/memories/${mid}`),

  /** Kỷ niệm cùng ngày-tháng hôm nay ở các năm trước — dùng cho thẻ "Ngày này năm xưa". */
  getOnThisDay: (fid: string) =>
    api.get<{ success: boolean; data: { memories: OnThisDayMemory[] } }>(`/families/${fid}/memories/on-this-day`),
}
