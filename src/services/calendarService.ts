import apiClient from './apiClient';

export type EventType = 'death_anniversary' | 'birthday' | 'anniversary' | 'holiday' | 'other';

export interface CalendarEvent {
  id: string;
  title: string;
  event_type: EventType;
  solar_date: string;
  lunar_month: number;
  lunar_day: number;
  is_leap_month: boolean;
  days_until: number;
  remind_days_before?: number;
  remind_morning?: boolean;
  notes?: string | null;
}

export const calendarService = {
  getUpcomingEvents: (familyId: string, days = 30) =>
    apiClient.get<{success: boolean; data: {events: CalendarEvent[]}}>(
      `/families/${familyId}/events/upcoming`,
      {params: {days}},
    ),

  getEventsByMonth: (familyId: string, month: string) =>
    apiClient.get<{success: boolean; data: {events: CalendarEvent[]}}>(
      `/families/${familyId}/events`,
      {params: {month}},
    ),

  createEvent: (familyId: string, data: {
    title: string;
    event_type: EventType;
    solar_date?: string;
    lunar_month?: number;
    lunar_day?: number;
    is_leap_month?: boolean;
    repeat_yearly?: boolean;
    remind_days_before?: number;
    remind_morning?: boolean;
    notes?: string;
  }) =>
    apiClient.post<{success: boolean; data: {event: CalendarEvent}}>(
      `/families/${familyId}/events`,
      data,
    ),

  updateEvent: (familyId: string, eventId: string, data: Partial<CalendarEvent>) =>
    apiClient.put<{success: boolean}>(`/families/${familyId}/events/${eventId}`, data),

  deleteEvent: (familyId: string, eventId: string) =>
    apiClient.delete<{success: boolean}>(`/families/${familyId}/events/${eventId}`),
};
