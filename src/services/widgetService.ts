import {memoryService} from './memoryService';
import {greetingService} from './greetingService';
import {calendarService} from './calendarService';

export interface WidgetData {
  photo_url: string | null;
  greeting_content: string | null;
  greeting_sender_name: string | null;
  event_reminder: string | null;
  updated_at: string;
}

/** Diễn giải sự kiện sắp tới thành 1 câu nhắc ấm áp cho widget/màn hình Ông bà. */
function formatEventReminder(title: string, solarDate: string, daysUntil: number): string {
  const d = new Date(solarDate);
  const dateLabel = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  if (daysUntil <= 0) {
    return `Hôm nay: ${title}`;
  }
  if (daysUntil === 1) {
    return `Ngày mai: ${title}`;
  }
  return `${dateLabel} — ${title} (còn ${daysUntil} ngày)`;
}

export const widgetService = {
  /**
   * Ghép dữ liệu widget từ các API thật (giống web ElderHomePage):
   * ảnh kỷ niệm mới nhất + lời chúc mới nhất + sự kiện sắp tới gần nhất.
   * Từng phần lỗi thì bỏ qua phần đó — widget vẫn hiển thị phần còn lại.
   */
  getWidgetData: async (familyId: string): Promise<WidgetData> => {
    const [memoriesRes, greetingsRes, eventsRes] = await Promise.allSettled([
      memoryService.getMemories(familyId, 1, 1),
      greetingService.getReceivedGreetings(1, 1),
      calendarService.getUpcomingEvents(familyId, 7),
    ]);

    let photoUrl: string | null = null;
    if (memoriesRes.status === 'fulfilled') {
      photoUrl = memoriesRes.value.data?.data?.memories?.[0]?.cover_photo_url ?? null;
    }

    let greetingContent: string | null = null;
    let greetingSenderName: string | null = null;
    if (greetingsRes.status === 'fulfilled') {
      const g = greetingsRes.value.data?.data?.greetings?.[0];
      if (g) {
        greetingContent = g.content;
        greetingSenderName = g.sender?.name ?? null;
      }
    }

    let eventReminder: string | null = null;
    if (eventsRes.status === 'fulfilled') {
      const ev = eventsRes.value.data?.data?.events?.[0];
      if (ev) {
        eventReminder = formatEventReminder(ev.title, ev.solar_date, ev.days_until);
      }
    }

    return {
      photo_url: photoUrl,
      greeting_content: greetingContent,
      greeting_sender_name: greetingSenderName,
      event_reminder: eventReminder,
      updated_at: new Date().toISOString(),
    };
  },
};
