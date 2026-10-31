# 09 — WEB FRONTEND REVIEW (2026-10-19)

> **Phạm vi:** `web/src/` — React/Vite/TypeScript (PWA), bao gồm cả tính năng mới `card/` (thiệp lời chúc). Đây là review **đọc code tĩnh** (không chạy build/test/lint thật). So sánh với review trước ngày 2026-10-13.

---

## 1. Tóm tắt thay đổi kể từ review trước

Khoảng 40+ commit trong 6 ngày (13–19/10). Các thay đổi lớn:

| Nhóm | Mô tả |
|---|---|
| **Tính năng mới** | Thiệp lời chúc (entry `card.html`, `src/card/`) — envelope animation, auth riêng, API riêng |
| **UX Giai đoạn F** | 28/35 mục — batch 2→5: voice button, collapse animation, danh xưng tương đối, quick replies |
| **Security fix** | Sprint 1+2: upload auth bypass đã vá, alive guards, race condition refresh token |
| **Bug fix** | Per-widget error tracking ở HomePage, emoji → Icon, SUPPORT_EMAIL từ constant |
| **Logo** | Logo mới "Gm", banner 20/10 trên landing page |
| **Join group** | QR scan và mã mời để join dòng họ |

---

## 2. Điểm số (web frontend, chỉ đánh giá tĩnh)

| Hạng mục | Điểm | Đánh giá |
|---|---|---|
| **Overall** | **72 / 100** | Tăng từ ~65 (ước tính web trước) |
| Authentication & Token | 80 / 100 | Token refresh, multi-tab sync, rate-limit countdown — tốt |
| Authorization (client guard) | 78 / 100 | Route guards rõ ràng, elder guard đúng vị trí |
| Error handling | 70 / 100 | Per-widget errors, friendly messages; nhưng production monitoring trống |
| Performance | 75 / 100 | Lazy load, preload, page cache, tree culling — tốt |
| Code quality | 82 / 100 | TypeScript đúng kiểu, service layer sạch, không `any` |
| New: Card feature | 68 / 100 | Isolated tốt; một số điểm cần chú ý |
| Accessibility | 65 / 100 | `aria-label` và `role` có trên nhiều thành phần; cần kiểm tra toàn bộ |

---

## 3. Điểm mạnh phát hiện trong lần review này

### 3.1 Token refresh & multi-tab sync
- `api.ts`: Một `refreshPromise` duy nhất cho mọi request đồng thời bị 401 → không duplicate refresh call
- `useAuthStore.ts`: `window.addEventListener('storage')` để đồng bộ logout/login giữa các tab — fix đúng gốc vấn đề
- Chỉ logout khi server **từ chối** (4xx) refresh, giữ phiên khi lỗi mạng (5xx/timeout) — đúng UX

### 3.2 Error handling per-widget ở GrandchildHomePage
- `Promise.allSettled` thay `Promise.all.catch` chung → mỗi widget hiện lỗi + nút thử lại riêng, không kéo đổ cả trang

### 3.3 Rate-limit countdown ở LoginPage
- `getRetryAfterSeconds()` đọc `retry_after_seconds` từ response 429 → đếm ngược hiển thị ngay, nút bị disable trong khi chờ

### 3.4 PageCache (stale-while-revalidate)
- RAM-only (không ghi localStorage), xóa khi logout → tránh lộ dữ liệu khi đổi tài khoản
- `clearPageCache()` khi bất kỳ mutate nào → đơn giản, an toàn, dễ suy luận

### 3.5 Route guards tập trung
- `RequireAuth / RequireFamily / RequireNotElder` đặt ở App.tsx, không phân tán trong từng trang
- `PaymentPage` vẫn có guard phòng thủ thứ 2 (in-page) nhưng không còn là lớp duy nhất

### 3.6 Card app isolation
- `src/card/` dùng `axios` và `localStorage` riêng (`gm_card_token`), không share interceptor với app chính
- `SessionProvider` cho card có logic xử lý 401/403 tách biệt hoàn toàn

### 3.7 Upload auth bypass đã vá
- `putToPresignedUrl()` giờ gửi `Authorization: Bearer <token>` — Sprint 1+2 đã đóng lỗ hổng từ review trước

### 3.8 imageResize.ts — dual-path EXIF
- Path 1: `createImageBitmap({ imageOrientation: 'from-image' })` — Chrome/FF/Safari desktop
- Path 2: `<img>` fallback — Chrome iOS, HEIC trên trình duyệt không hỗ trợ
- Output luôn JPEG → server không cần handle HEIC/HEIF

---

## 4. Findings (lần này)

### P1 — Cần xử lý sớm

#### WEB-P1-01: Production error monitoring không tồn tại
**File:** `src/utils/errorReporting.ts:6`
```typescript
export function reportError(error: unknown, context: string): void {
  console.error(`[${context}]`, error) // chỉ có thế này
}
```
**Vấn đề:** Mọi lỗi unhandledrejection, window.error, ErrorBoundary đều chỉ vào `console.error`. Ở production, không ai thấy các lỗi này. Comment ở file nói "khi có Sentry/GlitchTip thì gọi SDK tại đây" — nhưng chưa cài.

**Rủi ro:** Bugs production không được phát hiện cho đến khi người dùng báo. Đặc biệt nguy hiểm với ông bà không biết báo lỗi kỹ thuật.

**Fix:** Tích hợp GlitchTip (self-hosted, miễn phí) hoặc Sentry. Chỉ cần 2–3 dòng tại hàm này.

---

#### WEB-P1-02: `useAppConfig` cache không bao giờ làm mới
**File:** `src/hooks/useAppConfig.ts:6`
```typescript
let cached: AuthConfig | null = null  // module-level, tồn tại cả phiên
```
**Vấn đề:** Cờ tính năng (`family_tree`, `ai.photo_suggest`, `payments_enabled`…) được cache vĩnh viễn trong RAM từ lần fetch đầu tiên. Nếu admin bật/tắt tính năng ở server, người dùng đang online sẽ không thấy thay đổi cho đến khi reload trang.

**Rủi ro:** Người dùng thấy tính năng chưa được bật (hoặc không thấy tính năng vừa bật). Đặc biệt khi cần bật khẩn cấp tắt một tính năng có lỗi.

**Fix:** Thêm TTL (ví dụ: 30 phút) hoặc xóa `cached` khi logout.

---

### P2 — Nên xử lý trước release tiếp

#### WEB-P2-01: `EngagementInsightCard` nuốt lỗi hoàn toàn
**File:** `src/components/EngagementInsightCard.tsx:31`
```typescript
.catch(() => {})
```
**Vấn đề:** Nếu API lỗi, component tự ẩn đi và không có trace nào. Admin không biết mình đang thiếu thông tin.

**Fix:** Gọi `reportError()` trong catch block.

---

#### WEB-P2-02: TreeCanvas dùng `querySelectorAll` trong RAF loop
**File:** `src/components/familyTree/TreeCanvas.tsx:74`
```typescript
host.querySelectorAll<HTMLElement>('[data-row-y]').forEach(el => {
  el.style.transform = `...`
})
```
**Vấn đề:** Mỗi frame animation (`requestAnimationFrame`) gọi `querySelectorAll` tạo mới NodeList. Với cây lớn (>100 đời), đây là layout thrashing và GC pressure.

**Fix:** Cache list `[data-row-y]` khi tree layout thay đổi (không cache trong RAF).

---

#### WEB-P2-03: Card app không xử lý hết edge case refresh
**File:** `src/card/api.ts:56`
```typescript
} catch (e) {
  const status = (e as AxiosError).response?.status
  if (status && status >= 400 && status < 500) session.clear()
}
// không có return/reject rõ ràng sau khi refresh fail
```
**Vấn đề:** Khi refresh token fail do lỗi mạng (không có response), `session.clear()` không được gọi và `Promise.reject(error)` ở cuối vẫn bắn lỗi gốc (401), không phải lỗi refresh. Component gọi sẽ nhận lỗi 401 lại.

Trong main app (`api.ts:57`), sau khi refresh fail, code cũng không `return Promise.reject(error)` mà fall-through xuống dòng 57 `return Promise.reject(error)` bên ngoài — **tuy nhiên khi đó** `req._retry = true` nên không vòng lặp vô hạn. Vẫn OK nhưng lỗi trả về là lỗi gốc 401, không phải lỗi có thông điệp hữu ích.

**Fix:** Sau refresh fail, trả lỗi mô tả hơn: `return Promise.reject(new Error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'))`

---

#### WEB-P2-04: GedcomImport đọc file không-UTF-8 silently garbled
**File:** `src/components/familyTree/GedcomImport.tsx:46`
```typescript
reader.readAsText(f, 'utf-8')
```
**Vấn đề:** Nếu file `.ged` mã hóa Windows-1252 (phổ biến ở phần mềm gia phả cũ Việt Nam như FamilySearch, MacFamilyTree trên Windows cũ), các ký tự có dấu sẽ bị đọc sai mà không có cảnh báo. Dry-run sẽ báo "tên không hợp lệ" hoặc tạo người với tên lạ.

**Fix:** Thêm một dòng kiểm tra sau khi đọc — nếu phát hiện nhiều ký tự `�` (replacement char), báo người dùng rằng file có thể không phải UTF-8 và khuyên export lại bằng UTF-8.

---

#### WEB-P2-05: AssistantPage — `say()` thất bại silently cho browser-blocked audio
**File:** `src/pages/assistant/AssistantPage.tsx:38–44`
```typescript
el.play().catch(() => speak(a.text)) // trình duyệt chặn tự phát → đọc bằng giọng máy
```
**Vấn đề:** Nếu cả `el.play()` lẫn `speak()` (Web Speech) đều không khả dụng (ví dụ: Chrome Android khi microphone permission bị deny hoặc trang không phải HTTPS), ông bà sẽ thấy câu trả lời bằng chữ nhưng không có âm thanh và **không có thông báo lý do**.

**Fix:** Wrap `speak()` với kiểm tra `canSpeak()` và hiển thị toast nhỏ "Không đọc được bằng giọng — hãy đọc câu trả lời trên màn hình."

---

### P3 — Debt kỹ thuật / có thể để sau

#### WEB-P3-01: Dark mode CSS tokens có mặt nhưng bị force-disable
**File:** `src/App.tsx:196–198`
```typescript
useEffect(() => {
  document.documentElement.classList.remove('dark')
}, [])
```
**Tình trạng:** Dark mode CSS (`index.css` `.dark {}`) đã hoàn chỉnh với màu token riêng. App.tsx chủ động xóa class `dark` ở mỗi mount. Comment giải thích đây là intentional ("đã bỏ nút ở Cài đặt"). Dark mode tokens vẫn ship trong bundle nhưng không dùng được.

**Gợi ý:** Hoặc xóa hẳn CSS dark mode nếu thực sự bỏ (giảm bundle nhỏ), hoặc để lại và sẽ dùng sau. Không cần xử lý ngay.

---

#### WEB-P3-02: `xx-large` font size trong FONT_SIZES nhưng không trong User type
**File:** `src/config/constants.ts:124` vs `src/services/authService.ts:11`
```typescript
// constants.ts
'xx-large': { label: 'Siêu to', base: '20px', body: 'text-xl' }

// authService.ts
font_size: 'normal' | 'large' | 'x-large'  // không có xx-large
```
**Tình trạng:** `FONT_SIZES` có `xx-large` nhưng `User.font_size` type chỉ có 3 giá trị. CSS cũng có `[data-font-scale="xx-large"]`. Người dùng hiện tại không thể được cài `xx-large` vì form không cho phép (ProfilePage). Không gây lỗi runtime, chỉ là inconsistency cần clean up khi thêm tùy chọn này.

---

#### WEB-P3-03: Blob URL có thể bị leak trong VoiceRecorder review phase
**File:** `src/components/VoiceRecorder.tsx`

Khi user vào phase `review`, `preview.url` là objectURL. Nếu user navigate away mà không bấm "Lưu" hay "Thu lại", `cleanupStream()` được gọi (dừng microphone) nhưng `URL.revokeObjectURL(preview.url)` **không được gọi** vì preview URL được tạo trong `stop()` handler không trong cleanup effect.

**Tác động:** Memory leak nhỏ (1 blob URL per abandoned recording). Không ảnh hưởng security.

**Fix:** Trong `useEffect(() => () => cleanupStream(), [])`, cũng revoke `preview?.url`.

---

#### WEB-P3-04: `loadEvents` / `loadMembers` không debounce khi familyId thay đổi nhanh
**File:** `src/pages/home/GrandchildHomePage.tsx`

Khi `fid` thay đổi (ví dụ: người dùng switch family rất nhanh), có thể có race condition khi 2 fetch cùng chạy. `alive` flag giải quyết vấn đề dữ liệu stale nhưng network requests thừa vẫn đi ra.

**Tác động:** Minimal — chỉ xảy ra khi switch family nhiều lần nhanh, không có UI cho việc đó.

---

#### WEB-P3-05: `vite.config.ts` thiếu `sourcemap: false` cho production
**File:** `web/vite.config.ts`

Không có cấu hình `sourcemap` rõ ràng. Vite mặc định không tạo sourcemap ở production build, nên đây không phải lỗi nhưng nên explicit để rõ ràng.

---

## 5. Tính năng Card (thiệp lời chúc) — Review riêng

### Điểm mạnh
- **Isolation hoàn toàn:** `src/card/` dùng `http` instance riêng, `localStorage` key riêng (`gm_card_token`), không share state với app chính
- **Token refresh** đúng pattern của app chính (deduplicate với `refreshing` promise)
- **SessionProvider** xử lý `undefined` state (đang check) vs `null` (chưa đăng nhập) → không flash unauthorized

### Điểm cần chú ý

#### CARD-01: `cardLink()` dùng `window.location.origin`
**File:** `src/card/api.ts:107`
```typescript
export function cardLink(id: string): string {
  return `${window.location.origin}/v/${id}`
}
```
Nếu trang thiệp chạy ở subdomain khác (`guiyeuthuong.goldenmemories.vn`), link này đúng. Nhưng nếu route `/v/:id` không được cấu hình ở nginx chính, link sẽ 404. Cần verify nginx `server` block cho card app có `location /v/ { ... }`.

#### CARD-02: `createCard` hardcode `occasion: '20-10'`
**File:** `src/card/api.ts:93`
```typescript
createCard: (body) => http.post('/greeting-cards', { occasion: '20-10', ...body })
```
Body truyền vào có thể override `occasion` nếu caller set nó. Nhưng nếu body không set `occasion`, mặc định sẽ là `'20-10'`. Đây có thể intentional (sự kiện 20/10) nhưng khi làm thiệp cho dịp khác sẽ phải nhớ pass `occasion` rõ ràng.

#### CARD-03: Refresh token card không kết nối với main app logout
Khi main app logout (xóa `gm-auth` localStorage), card app không biết và vẫn giữ `gm_card_token`. Người dùng mở tab card sau khi logout vẫn có thể dùng được card (với token cũ của chính họ).

**Tác động:** Low risk — token cuối cùng sẽ hết hạn. Nhưng nếu cần logout hoàn toàn (ví dụ: mất thiết bị), cần xóa cả `gm_card_token`.

**Fix:** Trong `useAuthStore logout()`, cũng xóa `gm_card_token` và `gm_card_refresh`.

---

## 6. So sánh với findings từ review trước (2026-10-13)

| Finding cũ | Trạng thái web |
|---|---|
| Upload auth bypass (F-002 web) | ✅ **Đã fix** — `putToPresignedUrl` có Authorization header |
| `clearPageCache` multi-tab | ✅ **Đã fix** — storage event listener |
| Per-widget error states | ✅ **Đã fix** — `Promise.allSettled` ở GrandchildHomePage |
| Rate-limit countdown | ✅ **Đã fix** — `getRetryAfterSeconds()` + countdown timer |
| Emoji thô trong UI | ✅ **Đã fix** — batch chuyển sang Icon component |
| SUPPORT_EMAIL hardcode | ✅ **Đã fix** — từ `constants.ts` |
| Font scale bug | ✅ **Đã fix** — CSS + App.tsx effect |
| Error monitoring | ❌ **Chưa fix** — vẫn chỉ `console.error` |
| Token trong localStorage | ⚠️ Known debt — intentional, cần HttpOnly cookie dài hạn |
| Vite sourcemap | ℹ️ Mới phát hiện — không critical |

---

## 7. Checklist Architecture

| Quy tắc | Trạng thái |
|---|---|
| Không dùng `any` TypeScript | ✅ Không thấy `any` trong code đọc |
| Không class component | ✅ Function components + hooks |
| Không hardcode màu | ✅ CSS tokens qua Tailwind (`text-primary`, `bg-surface`…) |
| Elder không thấy thanh toán | ✅ `RequireNotElder` guard ở route level + in-page check |
| Không commit thẳng `master` | Không kiểm tra được từ review tĩnh |
| 2 frontend tách biệt | ✅ `src/card/` không import từ `src/` chính |

---

## 8. Verdict

**Web frontend: `IMPROVED — MOSTLY READY`**

So với review 13/10, web đã giải quyết phần lớn vấn đề phía client:
- Upload auth, multi-tab sync, rate-limit UX, per-widget errors đều đã fix
- Code quality cao, TypeScript đúng kiểu, architecture rõ ràng
- Tính năng mới (card) được isolate đúng cách

**Remaining blockers (từ review server vẫn còn):** Các P0/P1 cũ (F-001 đến F-016) chủ yếu ở backend, không thuộc scope web frontend. Web chỉ phản ánh state của API.

**Web-specific tasks còn lại:**
1. **P1:** Tích hợp error monitoring (GlitchTip/Sentry) — 1–2 giờ
2. **P1:** Thêm TTL cho `useAppConfig` cache — 30 phút
3. **P2:** `card/api.ts` — logout main app nên xóa card token
4. **P2:** Kiểm tra nginx routing cho `/v/:id` của card app

---

## 9. Files đọc trong review này

```
web/src/services/api.ts
web/src/services/authService.ts
web/src/services/memoryService.ts
web/src/services/healthService.ts
web/src/services/aiService.ts
web/src/services/notificationService.ts
web/src/services/familyTreeService.ts (trích)
web/src/services/uploadService.ts
web/src/store/useAuthStore.ts
web/src/store/useFamilyStore.ts (thông qua App.tsx)
web/src/utils/errorMessage.ts
web/src/utils/errorReporting.ts
web/src/utils/imageResize.ts
web/src/utils/pageCache.ts
web/src/utils/treeLayout.ts (trích)
web/src/utils/webPushClient.ts
web/src/hooks/useAppConfig.ts
web/src/config/constants.ts
web/src/styles/index.css
web/src/App.tsx
web/src/card/api.ts
web/src/card/session.tsx
web/vite.config.ts
web/src/pages/auth/LoginPage.tsx
web/src/pages/home/GrandchildHomePage.tsx (trích)
web/src/pages/home/ElderHomePage.tsx (trích)
web/src/pages/subscription/PaymentPage.tsx (trích)
web/src/pages/family/FamilyTreePage.tsx (trích)
web/src/pages/assistant/AssistantPage.tsx (trích)
web/src/components/familyTree/TreeCanvas.tsx (trích)
web/src/components/familyTree/PersonForm.tsx (trích)
web/src/components/familyTree/GedcomImport.tsx
web/src/components/familyTree/BulkPasteImport.tsx (trích)
web/src/components/AvatarUploader.tsx
web/src/components/ErrorFallback.tsx
web/src/components/OfflineBanner.tsx
web/src/components/EngagementInsightCard.tsx
web/src/components/VoiceRecorder.tsx (trích)
web/src/components/chat/ChatComposer.tsx
```
