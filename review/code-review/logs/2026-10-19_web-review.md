# 2026-10-19 — Web Frontend Review

**Ngày:** 2026-10-19  
**Loại:** Code review tĩnh (đọc code, không chạy test)  
**Phạm vi:** `web/src/` — React/Vite/TypeScript PWA + `src/card/` (thiệp lời chúc mới)  
**So với:** Review 2026-10-13 (review tổng toàn project)

---

## Tóm tắt

Khoảng 40+ commit kể từ review 13/10. Hầu hết finding web từ lần trước đã được fix:
- ✅ Upload auth bypass vá (`putToPresignedUrl` + Authorization header)
- ✅ Multi-tab sync logout/login
- ✅ Per-widget error tracking ở GrandchildHomePage
- ✅ Rate-limit countdown ở OTP flow
- ✅ Font scale bug (CSS + App.tsx effect)
- ✅ SUPPORT_EMAIL từ constant
- ✅ Emoji → Icon component

**Tính năng mới lớn:** Thiệp lời chúc (`src/card/`) — isolated tốt, auth riêng, không share state với app chính.

## Findings mới

| ID | Mức | Mô tả |
|---|---|---|
| WEB-P1-01 | P1 | Error monitoring production chỉ `console.error` — không có Sentry/GlitchTip |
| WEB-P1-02 | P1 | `useAppConfig` cache không bao giờ làm mới — feature flag thay đổi không phản ánh |
| WEB-P2-01 | P2 | `EngagementInsightCard` nuốt lỗi, không trace |
| WEB-P2-02 | P2 | TreeCanvas `querySelectorAll` trong RAF loop — layout thrashing |
| WEB-P2-03 | P2 | Card app: logout main app không xóa card token |
| WEB-P2-04 | P2 | GedcomImport: non-UTF-8 file đọc silently garbled |
| WEB-P2-05 | P2 | AssistantPage: audio fail không thông báo cho ông bà |
| WEB-P3-01 | P3 | Dark mode CSS có mặt nhưng force-disable |
| WEB-P3-02 | P3 | `xx-large` trong FONT_SIZES nhưng không trong User type |
| WEB-P3-03 | P3 | Blob URL leak nhỏ trong VoiceRecorder review phase |

## Điểm số web

| Hạng mục | Điểm |
|---|---|
| Overall | 72 / 100 |
| Auth/Token | 80 / 100 |
| Error handling | 70 / 100 |
| Performance | 75 / 100 |
| Code quality | 82 / 100 |
| Card feature | 68 / 100 |

## File review đầy đủ

→ [`code-review/09_WEB_REVIEW_OCT19.md`](../09_WEB_REVIEW_OCT19.md)
