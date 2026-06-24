import api from './api'

export interface GreetingTemplate { id: number; occasion: string; style: 'formal' | 'warm' | 'humorous' | 'poetry'; content: string }
export interface Greeting {
  id: string; sender: { id: string; name: string; avatar_url: string | null }
  content: string; photo_url: string | null; occasion: string | null
  read_at: string | null; reaction: 'heart' | 'smile' | 'thanks' | null; created_at: string
}

export const greetingService = {
  getTemplates: (occasion?: string, style?: string) =>
    api.get<{ success: boolean; data: { templates: GreetingTemplate[] } }>('/greetings/templates', { params: { occasion, style } }),

  sendGreeting: (fid: string, data: { receiver_id: string; content: string; template_id?: number; occasion?: string; photo_url?: string | null }) =>
    api.post<{ success: boolean; data: { greeting: Greeting } }>(`/families/${fid}/greetings`, data),

  getReceivedGreetings: (page = 1, limit = 20) =>
    api.get<{ success: boolean; data: { greetings: Greeting[] } }>('/greetings/received', { params: { page, limit } }),

  react: (gid: string, reaction: 'heart' | 'smile' | 'thanks') =>
    api.put<{ success: boolean }>(`/greetings/${gid}/react`, { reaction }),
}
