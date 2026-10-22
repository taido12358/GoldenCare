# server/src/utils

Utility functions cho backend.

## Files

| File | Mô tả |
|------|-------|
| `dateUtils.ts` | Xử lý ngày tháng (timezone, format) |
| `holidays.ts` | Danh sách ngày lễ Việt Nam |
| `ics.ts` | Tạo file .ics (iCalendar) |
| `logger.ts` | Winston logger wrapper |
| `lunarCalendar.ts` | Convert dương ↔ âm lịch (server-side) |
| `notify.ts` | Helper gửi thông báo (email + push) |
| `recurrence.ts` | Tính ngày lặp lại (daily/weekly/monthly/yearly) |
| `reminderTimes.ts` | Tính thời điểm nhắc nhở |
| `todoTemplates.ts` | Template tasks mẫu cho gia đình mới |
| `uploadedFile.ts` | Helpers xử lý file upload |

## Lưu ý timezone

**Luôn dùng UTC khi lưu DB.** Convert sang Asia/Ho_Chi_Minh chỉ khi trả về client.

```typescript
import { toVNTime, fromVNTime } from './dateUtils';
```
