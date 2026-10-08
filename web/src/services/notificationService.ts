import api from './api'

export type NotificationType = 'greeting' | 'heart' | 'memory' | 'comment' | 'subscription_expired' | 'medication_taken' | 'medication_missed' | 'inactive_elder' | 'assistant_alert' | 'assistant_question' | 'weekly_digest' | 'tree_claim' | 'memory_deleted'

export interface AppNotification {
  id: string
  family_id: string
  type: NotificationType
  title: string
  body: string | null
  data: Record<string, unknown> | null
  is_read: boolean
  created_at: string
}

export const notificationService = {
  list: (page = 1, limit = 20) =>
    api.get<{ success: boolean; data: { notifications: AppNotification[]; unread_count: number } }>(
      '/notifications', { params: { page, limit } }),

  unreadCount: () =>
    api.get<{ success: boolean; data: { unread_count: number } }>('/notifications/unread-count'),

  markRead: (id: string) =>
    api.post<{ success: boolean }>(`/notifications/${id}/read`),

  markAllRead: () =>
    api.post<{ success: boolean }>('/notifications/read-all'),

  remove: (id: string) =>
    api.delete<{ success: boolean }>(`/notifications/${id}`),
}
