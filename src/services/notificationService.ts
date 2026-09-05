import apiClient from './apiClient';

export type NotificationType = 'greeting' | 'heart' | 'memory' | 'comment' | 'subscription_expired';

export interface AppNotification {
  id: string;
  family_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

export const notificationService = {
  list: (page = 1, limit = 20) =>
    apiClient.get<{
      success: boolean;
      data: {notifications: AppNotification[]; unread_count: number};
    }>('/notifications', {params: {page, limit}}),

  unreadCount: () =>
    apiClient.get<{success: boolean; data: {unread_count: number}}>('/notifications/unread-count'),

  markRead: (id: string) => apiClient.post<{success: boolean}>(`/notifications/${id}/read`),

  markAllRead: () => apiClient.post<{success: boolean}>('/notifications/read-all'),

  remove: (id: string) => apiClient.delete<{success: boolean}>(`/notifications/${id}`),
};
