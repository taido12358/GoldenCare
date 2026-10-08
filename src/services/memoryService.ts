import apiClient from './apiClient';

export interface Memory {
  id: string;
  title: string;
  event_date: string;
  // Null khi kỷ niệm chưa có ảnh nào hoặc vừa xoá hết ảnh — xem server/src/routes/memory.ts.
  cover_photo_url: string | null;
  photo_count: number;
  created_by: {
    id: string;
    name: string;
  };
  // ADR-0011 (mô hình gia đình 2 cấp). 'group' = cả dòng họ xem được (giỗ tổ, họp mặt) — family_id
  // có thể KHÁC family hiện đang xem (kỷ niệm do 1 nhánh khác cùng dòng họ tạo).
  family_id?: string;
  visibility_scope?: 'family' | 'group';
  family_name?: string | null;
}

export interface MemoryDetail extends Memory {
  description: string | null;
  photos: Photo[];
  comment_count: number;
  reaction_count: number;
  user_reaction: 'heart' | 'smile' | 'wow' | null;
}

export interface MemoryComment {
  id: string;
  content: string;
  created_at: string;
  user: {id: string; name: string; avatar_url: string | null};
}

export interface Photo {
  id: string;
  original_url: string;
  thumbnail_url: string;
  file_size_bytes: number;
  taken_at: string | null;
  uploaded_by: {
    id: string;
    name: string;
  };
}

export interface PresignedUrlResponse {
  upload_url: string;
  file_key: string;
  public_url: string;
  expires_in_seconds: number;
}

export type MemorySort = 'newest' | 'oldest';

/** Kỷ niệm cùng ngày-tháng ở 1 năm trước ("Ngày này năm xưa"). */
export interface OnThisDayMemory extends Memory {
  years_ago: number;
}

export const memoryService = {
  getMemories: (
    familyId: string,
    page = 1,
    limit = 20,
    month?: string,
    sort: MemorySort = 'newest',
  ) =>
    apiClient.get<{
      success: boolean;
      data: {memories: Memory[]; pagination: {page: number; limit: number; total: number}};
    }>(`/families/${familyId}/memories`, {params: {page, limit, month, sort}}),

  createMemory: (
    familyId: string,
    data: {title: string; event_date: string; description?: string; visibility_scope?: 'family' | 'group'},
  ) =>
    apiClient.post<{success: boolean; data: {memory: Memory}}>(
      `/families/${familyId}/memories`,
      data,
    ),

  getMemoryDetail: (familyId: string, memoryId: string) =>
    apiClient.get<{success: boolean; data: {memory: MemoryDetail}}>(
      `/families/${familyId}/memories/${memoryId}`,
    ),

  getPresignedUrl: (data: {
    family_id: string;
    file_name: string;
    file_size_bytes: number;
    content_type: string;
  }) => apiClient.post<{success: boolean; data: PresignedUrlResponse}>('/upload/presigned', data),

  savePhotoMetadata: (familyId: string, memoryId: string, data: {
    original_url: string;
    thumbnail_url: string;
    file_size_bytes: number;
    taken_at?: string;
  }) =>
    apiClient.post<{success: boolean; data: {photo: Photo}}>(
      `/families/${familyId}/memories/${memoryId}/photos`,
      data,
    ),

  deletePhoto: (familyId: string, memoryId: string, photoId: string) =>
    apiClient.delete<{success: boolean}>(
      `/families/${familyId}/memories/${memoryId}/photos/${photoId}`,
    ),

  deleteMemory: (familyId: string, memoryId: string) =>
    apiClient.delete<{success: boolean}>(`/families/${familyId}/memories/${memoryId}`),

  /** Kỷ niệm cùng ngày-tháng hôm nay ở các năm trước — dùng cho thẻ "Ngày này năm xưa". */
  getOnThisDay: (familyId: string) =>
    apiClient.get<{success: boolean; data: {memories: OnThisDayMemory[]}}>(
      `/families/${familyId}/memories/on-this-day`,
    ),

  getComments: (familyId: string, memoryId: string) =>
    apiClient.get<{success: boolean; data: {comments: MemoryComment[]}}>(
      `/families/${familyId}/memories/${memoryId}/comments`,
    ),

  addComment: (familyId: string, memoryId: string, content: string) =>
    apiClient.post<{success: boolean; data: {comment: MemoryComment}}>(
      `/families/${familyId}/memories/${memoryId}/comments`,
      {content},
    ),

  deleteComment: (familyId: string, memoryId: string, commentId: string) =>
    apiClient.delete<{success: boolean}>(
      `/families/${familyId}/memories/${memoryId}/comments/${commentId}`,
    ),

  /** Bấm lại CÙNG cảm xúc để bỏ (toggle) — server tự xử lý, trả về trạng thái mới nhất. */
  toggleReaction: (familyId: string, memoryId: string, reaction: 'heart' | 'smile' | 'wow' = 'heart') =>
    apiClient.post<{success: boolean; data: {user_reaction: string | null; reaction_count: number}}>(
      `/families/${familyId}/memories/${memoryId}/reaction`,
      {reaction},
    ),
};
