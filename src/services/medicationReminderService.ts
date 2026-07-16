import notifee, {
  AndroidImportance,
  RepeatFrequency,
  TriggerType,
  type TimestampTrigger,
} from '@notifee/react-native';
import type {Medication} from './healthService';
import {logger} from '../utils/logger';

/**
 * Nhắc uống thuốc CỤC BỘ ngay trên máy (notifee) — hoạt động cả khi không mở app,
 * không cần server push. Chiến lược: mỗi lần đồng bộ thì huỷ toàn bộ lịch nhắc thuốc
 * cũ (id có tiền tố `med-`) rồi đặt lại theo danh sách thuốc mới nhất — đơn giản,
 * không bao giờ lệch giữa app và notification.
 */

const CHANNEL_ID = 'medication-reminders';
const ID_PREFIX = 'med-';

async function ensureChannel(): Promise<string> {
  return notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Nhắc uống thuốc',
    importance: AndroidImportance.HIGH,
    sound: 'default',
    vibration: true,
  });
}

/** Thời điểm sắp tới gần nhất của giờ HH:MM (hôm nay nếu chưa qua, mai nếu đã qua). */
function nextOccurrence(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) {
    return null;
  }
  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  if (hour > 23 || minute > 59) {
    return null;
  }
  const next = new Date();
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= Date.now()) {
    next.setDate(next.getDate() + 1);
  }
  return next.getTime();
}

/**
 * Đồng bộ lịch nhắc thuốc trên máy theo danh sách thuốc hiện tại của CHÍNH người
 * đang đăng nhập (chỉ gọi cho vai Ông/Bà — con cháu không cần máy mình reo hộ).
 * Nuốt lỗi có chủ đích: hỏng phần nhắc không được kéo sập màn hình gọi nó.
 */
export async function syncMedicationReminders(medications: Medication[]): Promise<void> {
  try {
    const settings = await notifee.requestPermission();
    if (settings.authorizationStatus < 1) {
      logger.info('medicationReminder: người dùng từ chối quyền thông báo');
      return;
    }
    const channelId = await ensureChannel();

    // Huỷ toàn bộ lịch nhắc thuốc cũ trước khi đặt lại.
    const existingIds = await notifee.getTriggerNotificationIds();
    const medIds = existingIds.filter(id => id.startsWith(ID_PREFIX));
    if (medIds.length > 0) {
      await notifee.cancelTriggerNotifications(medIds);
    }

    let scheduled = 0;
    for (const med of medications) {
      if (!med.is_active) {
        continue;
      }
      for (const time of med.reminder_times) {
        const timestamp = nextOccurrence(time);
        if (timestamp === null) {
          continue;
        }
        const trigger: TimestampTrigger = {
          type: TriggerType.TIMESTAMP,
          timestamp,
          repeatFrequency: RepeatFrequency.DAILY,
        };
        await notifee.createTriggerNotification(
          {
            id: `${ID_PREFIX}${med.id}-${time.replace(':', '')}`,
            title: '💊 Đến giờ uống thuốc rồi ạ!',
            body: med.dosage
              ? `${med.medication_name} — ${med.dosage} (${time})`
              : `${med.medication_name} (${time})`,
            android: {
              channelId,
              importance: AndroidImportance.HIGH,
              pressAction: {id: 'default'},
              smallIcon: 'ic_launcher',
            },
          },
          trigger,
        );
        scheduled += 1;
      }
    }
    logger.info('medicationReminder: đã đặt lịch nhắc', {count: scheduled});
  } catch (err: unknown) {
    logger.warn('medicationReminder: đồng bộ thất bại', err);
  }
}

/** Huỷ toàn bộ lịch nhắc thuốc — gọi khi đăng xuất. */
export async function cancelMedicationReminders(): Promise<void> {
  try {
    const existingIds = await notifee.getTriggerNotificationIds();
    const medIds = existingIds.filter(id => id.startsWith(ID_PREFIX));
    if (medIds.length > 0) {
      await notifee.cancelTriggerNotifications(medIds);
    }
  } catch (err: unknown) {
    logger.warn('medicationReminder: huỷ lịch nhắc thất bại', err);
  }
}
