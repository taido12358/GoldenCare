import api from './api'

export type EventType = 'death_anniversary' | 'birthday' | 'anniversary' | 'holiday' | 'other'

/** Kiểu lặp lại của sự kiện (Commad.md #1). */
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'lunar_yearly'

export interface CalendarEvent {
  id: string; title: string; event_type: EventType
  /** Gia đình nhỏ đã tạo — có thể khác :fid đang xem nếu visibility_scope='group' (nội dung chung dòng họ, ADR-0011). */
  family_id?: string
  /** Tên nhánh đã tạo (ADR-0013) — dùng để gắn badge khi khác nhánh đang xem. */
  family_name?: string | null
  /** 'group' = hiển thị cho mọi nhánh cùng dòng họ. Mặc định 'family' (chỉ riêng nhánh này). */
  visibility_scope?: 'family' | 'group'
  solar_date: string; anchor_solar_date?: string
  lunar_month: number; lunar_day: number; is_leap_month: boolean
  days_until: number
  recurrence?: Recurrence
  recurrence_interval?: number
  recurrence_weekday?: number | null
  recurrence_week_of_month?: number | null
  recurrence_end_date?: string | null
  category_id?: string | null
  category_name?: string | null
  category_color?: string | null
  category_icon?: string | null
  is_private?: boolean
  is_holiday?: boolean
  remind_days_before?: number; remind_morning?: boolean; notes?: string | null
}

export interface EventCategory {
  id: string; family_id: string; name: string; color: string; icon: string
}

export interface EventTodo {
  id: string; event_id: string; title: string; is_done: number | boolean; sort_order: number
}

export interface EventInvitee {
  id: string; event_id: string; name: string; phone: string | null
  status: 'pending' | 'invited' | 'confirmed' | 'declined'; note: string | null
}

export interface VoiceReminder {
  text: string; audio_url: string | null; date: string
}

export interface CreateEventPayload {
  title: string; event_type: EventType
  solar_date?: string; lunar_month?: number; lunar_day?: number; is_leap_month?: boolean
  recurrence?: Recurrence; recurrence_interval?: number
  recurrence_weekday?: number | null; recurrence_week_of_month?: number | null
  recurrence_end_date?: string | null
  category_id?: string | null; is_private?: boolean
  remind_days_before?: number; remind_morning?: boolean; notes?: string
  /** 'group' = hiển thị cho mọi nhánh cùng dòng họ (ADR-0011). Mặc định 'family'. */
  visibility_scope?: 'family' | 'group'
}

type EventsResp = { success: boolean; data: { events: CalendarEvent[] } }

export const calendarService = {
  // ── Lịch thuốc (calendar-dots) ─────────────────────────────────────────
  getMedicationDots: (fid: string, start: string, end: string) =>
    api.get<{ success: boolean; data: { dots: Record<string, number> } }>(`/families/${fid}/medications/calendar-dots`, { params: { start, end } }),

  // ── Sự kiện ──────────────────────────────────────────────────────────────
  getUpcomingEvents: (fid: string, days = 30) =>
    api.get<EventsResp>(`/families/${fid}/events/upcoming`, { params: { days } }),

  getEventsByMonth: (fid: string, month: string) =>
    api.get<EventsResp>(`/families/${fid}/events`, { params: { month } }),

  // Truyền from/to để backend khai triển sự kiện lặp + ngày lễ đúng khoảng đang xem.
  // Không truyền → backend dùng cửa sổ mặc định (~13 tháng tới).
  getAllEvents: (fid: string, from?: string, to?: string) =>
    api.get<EventsResp>(`/families/${fid}/events`, {
      params: from && to ? { from, to } : {},
    }),

  searchEvents: (fid: string, q: string) =>
    api.get<EventsResp>(`/families/${fid}/events/search`, { params: { q } }),

  getEvent: (fid: string, eid: string) =>
    api.get<{ success: boolean; data: { event: CalendarEvent } }>(`/families/${fid}/events/${eid}`),

  createEvent: (fid: string, data: CreateEventPayload) =>
    api.post<{ success: boolean; data: { event: CalendarEvent } }>(`/families/${fid}/events`, data),

  updateEvent: (fid: string, eid: string, data: Partial<CreateEventPayload>) =>
    api.put<{ success: boolean }>(`/families/${fid}/events/${eid}`, data),

  deleteEvent: (fid: string, eid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/events/${eid}`),

  // ── Phân loại (màu/icon dùng chung) ───────────────────────────────────────
  getCategories: (fid: string) =>
    api.get<{ success: boolean; data: { categories: EventCategory[] } }>(`/families/${fid}/categories`),

  createCategory: (fid: string, data: { name: string; color: string; icon: string }) =>
    api.post<{ success: boolean; data: { category: EventCategory } }>(`/families/${fid}/categories`, data),

  deleteCategory: (fid: string, cid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/categories/${cid}`),

  // ── Việc cần làm ───────────────────────────────────────────────────────────
  getTodos: (fid: string, eid: string) =>
    api.get<{ success: boolean; data: { todos: EventTodo[] } }>(`/families/${fid}/events/${eid}/todos`),

  addTodo: (fid: string, eid: string, title: string) =>
    api.post<{ success: boolean; data: { todo: EventTodo } }>(`/families/${fid}/events/${eid}/todos`, { title }),

  applyTodoTemplate: (fid: string, eid: string, eventType?: EventType) =>
    api.post<{ success: boolean; data: { todos: EventTodo[] } }>(
      `/families/${fid}/events/${eid}/todos/apply-template`, { event_type: eventType }),

  updateTodo: (fid: string, eid: string, tid: string, data: { title?: string; is_done?: boolean }) =>
    api.put<{ success: boolean }>(`/families/${fid}/events/${eid}/todos/${tid}`, data),

  deleteTodo: (fid: string, eid: string, tid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/events/${eid}/todos/${tid}`),

  // ── Người cần mời ──────────────────────────────────────────────────────────
  getInvitees: (fid: string, eid: string) =>
    api.get<{ success: boolean; data: { invitees: EventInvitee[] } }>(`/families/${fid}/events/${eid}/invitees`),

  addInvitee: (fid: string, eid: string, data: { name: string; phone?: string; note?: string }) =>
    api.post<{ success: boolean; data: { invitee: EventInvitee } }>(`/families/${fid}/events/${eid}/invitees`, data),

  updateInvitee: (fid: string, eid: string, iid: string, data: { name?: string; phone?: string; status?: string; note?: string }) =>
    api.put<{ success: boolean }>(`/families/${fid}/events/${eid}/invitees/${iid}`, data),

  deleteInvitee: (fid: string, eid: string, iid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/events/${eid}/invitees/${iid}`),

  // ── Nhắc giọng nói ─────────────────────────────────────────────────────────
  getVoiceReminderToday: (fid: string, refresh = false) =>
    api.get<{ success: boolean; data: { reminder: VoiceReminder; tts_enabled: boolean } }>(
      `/families/${fid}/voice-reminder/today`, { params: refresh ? { refresh: 1 } : {} }),

  // ── Xuất .ics (tải về, nhập thủ công vào Google/Outlook/Apple Calendar) ─────
  // responseType 'blob' — nội dung .ics không phải JSON, axios không tự parse.
  exportEventIcs: (fid: string, eid: string) =>
    api.get<Blob>(`/families/${fid}/events/${eid}/ics`, { responseType: 'blob' }),

  exportCalendarIcs: (fid: string) =>
    api.get<Blob>(`/families/${fid}/calendar.ics`, { responseType: 'blob' }),
}
