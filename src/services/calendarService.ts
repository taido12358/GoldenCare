import apiClient from './apiClient';

export type EventType = 'death_anniversary' | 'birthday' | 'anniversary' | 'holiday' | 'other';

/** Kiểu lặp lại của sự kiện (Commad.md #1). */
export type Recurrence =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'lunar_yearly';

export interface CalendarEvent {
  id: string;
  family_id?: string;
  visibility_scope?: 'family' | 'group';
  family_name?: string | null;
  title: string;
  event_type: EventType;
  solar_date: string;
  /** Ngày Dương gốc đã lưu (khác solar_date khi sự kiện lặp). */
  anchor_solar_date?: string;
  lunar_month: number;
  lunar_day: number;
  is_leap_month: boolean;
  days_until: number;
  recurrence?: Recurrence;
  recurrence_interval?: number;
  recurrence_weekday?: number | null;
  recurrence_week_of_month?: number | null;
  recurrence_end_date?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  category_color?: string | null;
  category_icon?: string | null;
  is_private?: boolean;
  is_holiday?: boolean;
  remind_days_before?: number;
  remind_morning?: boolean;
  notes?: string | null;
}

export interface EventCategory {
  id: string;
  family_id: string;
  name: string;
  color: string;
  icon: string;
}

export interface EventTodo {
  id: string;
  event_id: string;
  title: string;
  is_done: number | boolean;
  sort_order: number;
}

export interface EventInvitee {
  id: string;
  event_id: string;
  name: string;
  phone: string | null;
  status: 'pending' | 'invited' | 'confirmed' | 'declined';
  note: string | null;
}

export interface VoiceReminder {
  text: string;
  audio_url: string | null;
  date: string;
}

export interface CreateEventPayload {
  title: string;
  event_type: EventType;
  solar_date?: string;
  lunar_month?: number;
  lunar_day?: number;
  is_leap_month?: boolean;
  recurrence?: Recurrence;
  recurrence_interval?: number;
  recurrence_weekday?: number | null;
  recurrence_week_of_month?: number | null;
  recurrence_end_date?: string | null;
  category_id?: string | null;
  is_private?: boolean;
  remind_days_before?: number;
  remind_morning?: boolean;
  notes?: string;
  // ADR-0011 (mô hình gia đình 2 cấp). Mặc định 'family' — 'group' = cả dòng họ xem được.
  visibility_scope?: 'family' | 'group';
}

type EventsResp = {success: boolean; data: {events: CalendarEvent[]}};

export const calendarService = {
  // ── Sự kiện ──────────────────────────────────────────────────────────────
  getUpcomingEvents: (familyId: string, days = 30) =>
    apiClient.get<EventsResp>(`/families/${familyId}/events/upcoming`, {params: {days}}),

  getEventsByMonth: (familyId: string, month: string) =>
    apiClient.get<EventsResp>(`/families/${familyId}/events`, {params: {month}}),

  searchEvents: (familyId: string, q: string) =>
    apiClient.get<EventsResp>(`/families/${familyId}/events/search`, {params: {q}}),

  getEvent: (familyId: string, eventId: string) =>
    apiClient.get<{success: boolean; data: {event: CalendarEvent}}>(
      `/families/${familyId}/events/${eventId}`,
    ),

  createEvent: (familyId: string, data: CreateEventPayload) =>
    apiClient.post<{success: boolean; data: {event: CalendarEvent}}>(
      `/families/${familyId}/events`,
      data,
    ),

  updateEvent: (familyId: string, eventId: string, data: Partial<CreateEventPayload>) =>
    apiClient.put<{success: boolean}>(`/families/${familyId}/events/${eventId}`, data),

  deleteEvent: (familyId: string, eventId: string) =>
    apiClient.delete<{success: boolean}>(`/families/${familyId}/events/${eventId}`),

  // ── Phân loại (màu/icon dùng chung cả gia đình) ─────────────────────────────
  getCategories: (familyId: string) =>
    apiClient.get<{success: boolean; data: {categories: EventCategory[]}}>(
      `/families/${familyId}/categories`,
    ),

  createCategory: (familyId: string, data: {name: string; color: string; icon: string}) =>
    apiClient.post<{success: boolean; data: {category: EventCategory}}>(
      `/families/${familyId}/categories`,
      data,
    ),

  updateCategory: (
    familyId: string,
    categoryId: string,
    data: {name?: string; color?: string; icon?: string},
  ) =>
    apiClient.put<{success: boolean}>(
      `/families/${familyId}/categories/${categoryId}`,
      data,
    ),

  deleteCategory: (familyId: string, categoryId: string) =>
    apiClient.delete<{success: boolean}>(`/families/${familyId}/categories/${categoryId}`),

  // ── Việc cần làm ────────────────────────────────────────────────────────────
  getTodos: (familyId: string, eventId: string) =>
    apiClient.get<{success: boolean; data: {todos: EventTodo[]}}>(
      `/families/${familyId}/events/${eventId}/todos`,
    ),

  addTodo: (familyId: string, eventId: string, title: string) =>
    apiClient.post<{success: boolean; data: {todo: EventTodo}}>(
      `/families/${familyId}/events/${eventId}/todos`,
      {title},
    ),

  applyTodoTemplate: (familyId: string, eventId: string, eventType?: EventType) =>
    apiClient.post<{success: boolean; data: {todos: EventTodo[]}}>(
      `/families/${familyId}/events/${eventId}/todos/apply-template`,
      {event_type: eventType},
    ),

  updateTodo: (
    familyId: string,
    eventId: string,
    todoId: string,
    data: {title?: string; is_done?: boolean},
  ) =>
    apiClient.put<{success: boolean}>(
      `/families/${familyId}/events/${eventId}/todos/${todoId}`,
      data,
    ),

  deleteTodo: (familyId: string, eventId: string, todoId: string) =>
    apiClient.delete<{success: boolean}>(
      `/families/${familyId}/events/${eventId}/todos/${todoId}`,
    ),

  // ── Người cần mời ───────────────────────────────────────────────────────────
  getInvitees: (familyId: string, eventId: string) =>
    apiClient.get<{success: boolean; data: {invitees: EventInvitee[]}}>(
      `/families/${familyId}/events/${eventId}/invitees`,
    ),

  addInvitee: (
    familyId: string,
    eventId: string,
    data: {name: string; phone?: string; note?: string},
  ) =>
    apiClient.post<{success: boolean; data: {invitee: EventInvitee}}>(
      `/families/${familyId}/events/${eventId}/invitees`,
      data,
    ),

  updateInvitee: (
    familyId: string,
    eventId: string,
    inviteeId: string,
    data: {name?: string; phone?: string; status?: string; note?: string},
  ) =>
    apiClient.put<{success: boolean}>(
      `/families/${familyId}/events/${eventId}/invitees/${inviteeId}`,
      data,
    ),

  deleteInvitee: (familyId: string, eventId: string, inviteeId: string) =>
    apiClient.delete<{success: boolean}>(
      `/families/${familyId}/events/${eventId}/invitees/${inviteeId}`,
    ),

  // ── Nhắc giọng nói ──────────────────────────────────────────────────────────
  getVoiceReminderToday: (familyId: string, refresh = false) =>
    apiClient.get<{success: boolean; data: {reminder: VoiceReminder; tts_enabled: boolean}}>(
      `/families/${familyId}/voice-reminder/today`,
      {params: refresh ? {refresh: 1} : {}},
    ),
};
