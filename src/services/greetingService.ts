import apiClient from './apiClient';
import type {UserRole} from './authService';

export interface GreetingTemplate {
  id: number;
  occasion: string;
  style: 'formal' | 'warm' | 'humorous' | 'poetry';
  content: string;
}

export interface Greeting {
  id: string;
  sender: {
    id: string;
    name: string;
    avatar_url: string | null;
  };
  content: string;
  photo_url: string | null;
  occasion: string | null;
  read_at: string | null;
  reaction: 'heart' | 'smile' | 'thanks' | null;
  created_at: string;
  family_name?: string | null;
}

/** Lời chúc do mình gửi — kèm người nhận (có role) + trạng thái đã xem/phản hồi. */
export interface SentGreeting {
  id: string;
  receiver: {
    id: string;
    name: string;
    avatar_url: string | null;
    role: UserRole;
  };
  content: string;
  photo_url: string | null;
  occasion: string | null;
  read_at: string | null;
  reaction: 'heart' | 'smile' | 'thanks' | null;
  created_at: string;
  family_name?: string | null;
}

export const greetingService = {
  getTemplates: (occasion?: string, style?: string) =>
    apiClient.get<{success: boolean; data: {templates: GreetingTemplate[]}}>(
      '/greetings/templates',
      {params: {occasion, style}},
    ),

  sendGreeting: (familyId: string, data: {
    receiver_id: string;
    content: string;
    template_id?: number;
    occasion?: string;
    photo_url?: string | null;
  }) =>
    apiClient.post<{success: boolean; data: {greeting: Greeting}}>(
      `/families/${familyId}/greetings`,
      data,
    ),

  getReceivedGreetings: (page = 1, limit = 20) =>
    apiClient.get<{success: boolean; data: {greetings: Greeting[]}}>('/greetings/received', {
      params: {page, limit},
    }),

  getSentGreetings: (page = 1, limit = 20) =>
    apiClient.get<{success: boolean; data: {greetings: SentGreeting[]}}>('/greetings/sent', {
      params: {page, limit},
    }),

  react: (greetingId: string, reaction: 'heart' | 'smile' | 'thanks') =>
    apiClient.put<{success: boolean}>(`/greetings/${greetingId}/react`, {reaction}),
};
