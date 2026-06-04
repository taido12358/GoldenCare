import apiClient from './apiClient';

export interface WidgetData {
  photo_url: string | null;
  greeting_content: string | null;
  greeting_sender_name: string | null;
  event_reminder: string | null;
  updated_at: string;
}

export const widgetService = {
  getWidgetData: (userId: string) =>
    apiClient.get<{success: boolean; data: WidgetData}>(`/widget/${userId}`),

  refreshWidget: (userId: string) =>
    apiClient.post<{success: boolean}>(`/widget/${userId}/refresh`),
};
