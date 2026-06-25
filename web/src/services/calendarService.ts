import api from './api'

export type EventType = 'death_anniversary' | 'birthday' | 'anniversary' | 'holiday' | 'other'

export interface CalendarEvent {
  id: string; title: string; event_type: EventType
  solar_date: string; lunar_month: number; lunar_day: number; is_leap_month: boolean
  days_until: number; remind_days_before?: number; remind_morning?: boolean; notes?: string | null
}

export const calendarService = {
  getUpcomingEvents: (fid: string, days = 30) =>
    api.get<{ success: boolean; data: { events: CalendarEvent[] } }>(`/families/${fid}/events/upcoming`, { params: { days } }),

  getEventsByMonth: (fid: string, month: string) =>
    api.get<{ success: boolean; data: { events: CalendarEvent[] } }>(`/families/${fid}/events`, { params: { month } }),

  // Không truyền month → backend trả toàn bộ sự kiện của gia đình (lọc client-side cho các view tuần/tháng/năm).
  getAllEvents: (fid: string) =>
    api.get<{ success: boolean; data: { events: CalendarEvent[] } }>(`/families/${fid}/events`),

  createEvent: (fid: string, data: Partial<CalendarEvent> & { title: string; event_type: EventType }) =>
    api.post<{ success: boolean; data: { event: CalendarEvent } }>(`/families/${fid}/events`, data),

  updateEvent: (fid: string, eid: string, data: Partial<CalendarEvent>) =>
    api.put<{ success: boolean }>(`/families/${fid}/events/${eid}`, data),

  deleteEvent: (fid: string, eid: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/events/${eid}`),
}
