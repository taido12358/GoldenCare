import api from './api'

export interface AssistantAction { type: 'call' | 'forward' | 'open'; label: string; phone?: string; path?: string }
export interface AssistantAnswer {
  intent: string
  kind: 'info' | 'emergency' | 'deferred' | 'unknown'
  text: string
  disclaimer: string | null
  actions: AssistantAction[]
  notified: boolean
  audio_url: string | null
}

export const assistantService = {
  /** Hỏi trợ lý (không LLM): an toàn → dữ liệu của chính họ → FAQ đã duyệt → chuyển con cháu. */
  ask: (text: string, familyId?: string) =>
    api.post<{ success: boolean; data: AssistantAnswer }>('/assistant/ask', { text, ...(familyId ? { family_id: familyId } : {}) }),

  /** Ông bà chủ động bấm "Nhắn con cháu" — gửi câu hỏi tới con cháu trong gia đình. */
  forward: (text: string) =>
    api.post<{ success: boolean; data: { sent: boolean; message: string } }>('/assistant/forward', { text }),
}
