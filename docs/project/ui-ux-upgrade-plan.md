# Kế hoạch nâng cấp UI/UX — Golden Memories

> Trạng thái: **PHẦN LỚN ĐÃ IMPLEMENTED** (11 task, TASK-002 → TASK-012 — xem mục 0.1 "Tổng kết tiến độ"). Kế hoạch gốc viết bởi AI Agent ngày 2026-09-03, triển khai liên tục ngay sau đó.
> Mục tiêu: đưa trải nghiệm từ "chạy tốt, đúng nghiệp vụ" lên **cảm giác cao cấp, đáng tin, đáng nhớ** — xứng với tên gọi *Golden Memories* — đồng thời bổ sung các chức năng còn thiếu để sản phẩm tròn trịa hơn.
> **Lưu ý quan trọng**: mọi mục "IMPLEMENTED" trong tài liệu này đã qua `tsc --noEmit`/`eslint`/`npm run build` sạch nhưng **CHƯA VERIFIED** — chưa chạy `npm run migrate` trên DB thật, chưa test với dữ liệu thật, chưa chạy trên thiết bị/trình duyệt thật. Xem từng `tasks/backlog/TASK-0XX.md` mục "Testing" để biết chính xác còn thiếu bước nào trước khi coi là xong hẳn.

## 0.1 Tổng kết tiến độ (cập nhật sau đợt triển khai liên tục)

| Giai đoạn | Mục | Trạng thái | Task |
|---|---|---|---|
| A | 1. Toast/Snackbar | ✅ IMPLEMENTED | [TASK-002](../../tasks/backlog/TASK-002.md) |
| A | 2. Bộ icon line/duotone thay emoji | ✅ IMPLEMENTED (chỉ web — `web/src/components/Icon.tsx`, tự vẽ SVG, không cần thư viện ngoài, xem commit `4334b06`); app di động vẫn dùng emoji, chưa làm | — |
| A | 3. Token `motion.ts` + dark token chuẩn bị | ✅ IMPLEMENTED | [TASK-003](../../tasks/backlog/TASK-003.md) |
| B | 4. "Ngày này năm xưa" | ✅ IMPLEMENTED | [TASK-004](../../tasks/backlog/TASK-004.md) |
| B | 5. Trung tâm thông báo trong app | ✅ IMPLEMENTED | [TASK-005](../../tasks/backlog/TASK-005.md) |
| B | 6. Photo viewer: pinch-zoom, vuốt để đóng, double-tap thả tim | ✅ IMPLEMENTED (thiếu shared-element — cần dependency mới) | [TASK-006](../../tasks/backlog/TASK-006.md) |
| C | 7. Tìm kiếm toàn cục | ✅ IMPLEMENTED | [TASK-007](../../tasks/backlog/TASK-007.md) |
| C | 8. Bình luận/thả tim trên kỷ niệm | ✅ IMPLEMENTED (thiếu video ngắn — cần đánh giá quota trước) | [TASK-008](../../tasks/backlog/TASK-008.md) |
| C | 9. Xuất `.ics` | ✅ IMPLEMENTED, chỉ web (app cần dependency mới; feed webcal cần quyết định bảo mật riêng) | [TASK-009](../../tasks/backlog/TASK-009.md) |
| C | 10. Dark mode Con cháu (bật UI thật) | ✅ IMPLEMENTED, chỉ web (app di động chưa làm — Reanimated theme switch khác cơ chế) — `darkMode: 'class'` + CSS variable cho 9 token lõi + warm-50/100, toggle ở Cài đặt, Ông bà luôn bị ép sáng. Verify trực tiếp bằng Chrome (phiên đăng nhập giả) trên các trang không cần dữ liệu API thật; trang cần dữ liệu thật (Trang chủ, Quản lý thành viên...) chưa verify | — |
| D | 11. Widget màn hình chính native | ⏸ Blocked hạ tầng — cần build/test trên thiết bị thật (đã có trong `tasks/backlog/README.md` từ trước) | — |
| D | 12. Onboarding tour | ✅ IMPLEMENTED | [TASK-010](../../tasks/backlog/TASK-010.md) |
| D | 12. App Lock (PIN/vân tay) | ⏸ Chưa làm — cần thêm dependency (`react-native-keychain`/sinh trắc học) + test thiết bị thật | — |
| D | 12. Voice message (ghi âm gửi lời nhắn) | ⏸ Chưa làm — cần thêm dependency ghi âm mới | — |
| D | 13. Insight nhắc gắn kết | ✅ IMPLEMENTED | [TASK-011](../../tasks/backlog/TASK-011.md) |
| D | 13. "Năm nhìn lại" cuối năm | ✅ IMPLEMENTED (chưa xuất PDF/chia sẻ ra ngoài) | [TASK-012](../../tasks/backlog/TASK-012.md) |
| D | 14. Cây gia phả, offline-first | ⏸ Chưa làm — quy mô lớn, nên tách kế hoạch riêng | — |

**13/17 mục đã IMPLEMENTED** (một số một phần hoặc chỉ web, ghi rõ trong từng dòng — cập nhật 2026-09-11: mục 2 icon set và mục 10 dark mode đã bật cho web trong đợt tìm lỗi + nâng cấp mở rộng, xem `logs/ai-agent/sessions/2026/09/2026-09-11-session-004.md` và commit `36cf8ef`). 4 mục còn lại đều bị chặn bởi 1 trong 3 lý do: (a) cần thêm dependency mới → nên hỏi ý kiến người dùng trước khi thêm, (b) cần build/test trên thiết bị thật mà môi trường này không làm được, hoặc (c) quy mô đủ lớn để xứng đáng có kế hoạch/task riêng thay vì làm vội trong đợt này.

---

## 0. Phương pháp đánh giá

Đã đọc: toàn bộ danh sách màn hình/trang (`src/screens/**`, `web/src/pages/**`), component dùng chung 2 nền tảng, 2 bảng màu (`Rule/01-mau-sac-app.md`, `Rule/02-mau-sac-web.md`), luật UX Ông bà (`Rule/05-ux-ong-ba.md`), tài liệu chức năng (`taido/ChucNang.md`), trạng thái dự án (`tasks/state/`). Đối chiếu code thật của vài màn hình đại diện (trang chủ Con cháu ở cả 2 nền tảng, `Button` 2 nơi) để đánh giá đúng mức độ hoàn thiện hiện tại, tránh đề xuất viển vông.

**Kết luận nền tảng:** đây **không phải app sơ khai** — đã có gradient, glow trang trí, `hover-lift`, glassmorphism nhẹ, `FadeInView`/`Animated` spring, skeleton, wood-texture ở web. Việc "nâng tầm" ở đây là **tinh chỉnh có chủ đích** (motion vật lý thật, phản hồi tức thời không chặn màn hình, hệ icon nhất quán, dark mode, cá nhân hoá) — không phải đập đi làm lại.

---

## 1. Đánh giá hiện trạng

### 1.1 Điểm mạnh nên giữ nguyên

- (Lịch sử, xem [ADR-0005](../decisions/ADR-0005-unified-warm-brand-identity.md)) Ban đầu tách bạch 2 nhận diện màu theo ADR-0001 (xanh dương app / cam đào-vàng đồng-sage web); app sau đó đã rebrand sang cùng tông "Ấm Gia Đình" với web, mỗi bên vẫn giữ token file riêng, không copy hex/component thẳng giữa 2 module.
- Token hoá tốt: `Colors`/`Spacing`/`Radius`/`Elevation` (app), Tailwind config + `warm-*` scale (web) — không hardcode hex.
- Đã có chiều sâu chuyển động cơ bản: `FadeInView`, spring-scale trên `Button` app, `hover-lift`/`animate-fade-in` trên web.
- Luật UX Ông bà rất kỹ và đã áp dụng nhất quán (`ElderText`, tab bar tự phóng to, không trang trí thừa ở trang elder).
- Business rule nhạy cảm (ông bà không thấy thanh toán, không xoá ảnh khi downgrade) đã được **code + test tự vệ ở tầng component** (`GrandchildHomePage.tsx` có comment giải thích rõ tại sao check `isElder` 2 lớp) — mức trưởng thành kỹ thuật cao.

### 1.2 Điểm đang kéo trải nghiệm xuống mức "ứng dụng nội bộ" thay vì "sản phẩm cao cấp"

| # | Vấn đề | Bằng chứng | Vì sao chưa "sịn" |
|---|---|---|---|
| 1 | Phản hồi hành động dùng dialog chặn màn hình | `Alert.alert` (68 chỗ trong `src/screens`), `alert()` (9 chỗ trong `web/src`) | App cao cấp dùng toast/snackbar không chặn thao tác tiếp theo; `Alert.alert`/`alert()` là mặc định hệ điều hành, cảm giác "chưa hoàn thiện". Không có component `Toast` dùng chung ở cả 2 nền tảng. |
| 2 | Icon chắp vá bằng emoji thô | `📸💌📅💊❤️🏠` rải khắp `GrandchildHomeScreen.tsx`, `GrandchildHomePage.tsx`, `QUICK_ACTIONS`… | Emoji render khác nhau theo hệ điều hành/font (Android/iOS/trình duyệt), không đồng bộ độ dày nét — trông như prototype, không phải bộ nhận diện được thiết kế riêng. |
| 3 | Không có Dark Mode | Không tìm thấy theme tối ở cả `src/theme` lẫn `web/tailwind.config.ts` | Thiếu tuỳ chọn cơ bản người dùng hiện đại kỳ vọng, đặc biệt dùng buổi tối (đối tượng chính: con cháu bận rộn, xem trước khi ngủ). |
| 4 | Không có chuyển cảnh giữa màn hình/trang | App dùng `@react-navigation/native-stack` mặc định; web không thấy Framer Motion/page transition | Chuyển trang "cứng", mất cảm giác liền mạch — khác biệt lớn giữa app "tốt" và app "sịn" nằm ở chi tiết chuyển động này. |
| 5 | Không có trung tâm thông báo trong app | Không tìm thấy `Notification*Screen/Page`, không có bảng lịch sử thông báo | Có push token ở backend nhưng người dùng không có nơi xem lại thông báo đã bỏ lỡ. |
| 6 | Tìm kiếm chỉ có ở Lịch | Chỉ có `SearchEventsScreen/Page` | Không tìm được kỷ niệm/ảnh/thành viên/lời chúc theo từ khoá — hạn chế khi dữ liệu gia đình nhiều năm tích luỹ. |
| 7 | Không có trải nghiệm "hoài niệm chủ động" | Timeline chỉ xem theo tháng/sự kiện, không có nhắc "Ngày này năm xưa" | Đây đúng ra là tính năng cảm xúc mạnh nhất cho một app tên "Golden Memories" nhưng hiện chưa có. |
| 8 | Ảnh viewer cơ bản | `PhotoViewerScreen.tsx` — cần xác nhận có pinch-zoom/gesture chưa, `LazyImage` web chỉ có shimmer | Thiếu pinch-to-zoom mượt, double-tap-heart, shared-element transition từ thumbnail → full ảnh. |
| 9 | Không có onboarding tour lần đầu | Vào thẳng `RoleSelection` → sử dụng ngay, không coachmark giới thiệu 4 tính năng lõi | Người dùng lớn tuổi/ít rành công nghệ (kể cả con cháu lần đầu) không được dẫn dắt. |
| 10 | Widget màn hình chính — sản phẩm quan trọng nhất theo `overview.md` — vẫn là 🧩 (thiếu native module) | `taido/ChucNang.md` mục 3 | Đây là rủi ro trải nghiệm lớn nhất: tài liệu tự nhận widget là "điểm chạm hàng ngày, sản phẩm quan trọng nhất" nhưng chưa build. |

---

## 2. Tầm nhìn thiết kế mục tiêu

> "Mở app lên phải thấy ấm, mượt và chắc tay — mỗi thao tác đều có phản hồi tinh tế, mỗi màn hình đều có một nhịp chuyển động riêng, và ông bà vẫn thấy đơn giản như ngày đầu."

Ba trụ cột, áp cho cả 2 frontend nhưng **mỗi bên vẫn giữ token file riêng** (xem [ADR-0005](../decisions/ADR-0005-unified-warm-brand-identity.md)):

1. **Chuyển động có chủ đích (Motion with purpose)** — mọi transition đều trả lời "phần tử này đi đâu, thành cái gì" (shared element), không dùng fade rời rạc cho mọi thứ.
2. **Phản hồi tức thời, không chặn (Responsive feedback)** — thay dialog hệ điều hành bằng toast/snackbar/skeleton/optimistic UI.
3. **Nhất quán thị giác đến từng icon (Systemic consistency)** — một bộ icon line/duotone thật sự thay vì emoji lắp ráp; emoji chỉ giữ lại ở **nội dung văn hoá** (Tết 🧧, Trung Thu 🥮, lời chúc ấm áp) — đúng tinh thần "gia đình Việt", không phải bỏ hoàn toàn.

---

## 3. Design System 2.0

### 3.1 App di động (`src/theme/`) — đã rebrand sang "Ấm Gia Đình" (xem ADR-0005), KHÔNG đổi bảng màu gốc thêm nữa trong đợt này

- **Mở rộng token, không thay token cũ:** thêm `motion.ts` (duration `fast 150/base 250/slow 400`, easing spring chuẩn hoá) và bộ token `dark*` song song (dùng cho toggle dark mode ở giao diện Con cháu — xem 3.3).
- **Nâng cấp Button/Card lên Reanimated 3** (thay `Animated` API cũ) để có spring vật lý thật, đỡ giật trên máy yếu — cấu hình `react-native-reanimated` đã phổ biến, tương thích RN 0.76.
- **Bottom tab bar tuỳ biến**: pill nổi, icon morph khi active, thay vì tab bar mặc định của `@react-navigation/bottom-tabs`.
- **Bộ icon line/duotone** (ví dụ `phosphor-react-native` hoặc `react-native-vector-icons` bộ Phosphor) cho: tab bar, quick actions, section header — giữ emoji riêng cho nội dung (lời chúc, thông báo lễ Tết).
- **`Toast`/`Snackbar` component mới** trong `src/components/` — thay dần `Alert.alert` cho các thông báo **không cần xác nhận** (lưu thành công, gửi lời chúc thành công...); giữ `Alert.alert` **chỉ** cho hành động phá huỷ cần xác nhận (xoá thành viên, xoá sự kiện) — đúng tinh thần rule "chữ tín hiệu đúng ngữ nghĩa".
- **Ảnh & gesture**: nâng `PhotoViewerScreen` bằng `react-native-gesture-handler` + `react-native-reanimated` cho pinch-zoom, double-tap-heart, vuốt xuống để đóng có parallax.

### 3.2 Web (`web/tailwind.config.ts`) — vẫn "Ấm Gia Đình"

- **Dark mode ấm** (`darkMode: 'class'` của Tailwind) — không phải xám lạnh thông thường: nền nâu than ấm (`warm-950`/`#2B2118` làm nền, giữ `primary`/`secondary` sáng hơn một chút để đủ tương phản). Chỉ bật cho giao diện Con cháu; **trang Ông bà giữ nguyên cố định sáng** theo đúng Rule 05 ("giữ tối giản, không thêm animation/hero rườm rà").
- **Page transition** bằng `framer-motion` (thêm dependency có kiểm soát — đổi lại là dependency có giá trị lớn nhất trong danh sách này) cho chuyển route chính, tôn trọng rule "không thêm dependency trừ khi thật cần".
- **Thay toast tự chế (nếu có)/`alert()` bằng 1 hệ `Toast` chuẩn** dùng chung `Layout.tsx` (provider ở gốc app), style theo `shadow-soft` + `rounded-3xl` sẵn có.
- **Icon set thống nhất** (`lucide-react`, nhẹ, tree-shakable) thay emoji trong nav/nút hành động chính; giữ emoji cho `EVENT_TYPES`, lời chúc, banner lễ tết — đúng bản sắc "ấm gia đình Việt".
- **Data viz nâng cấp** cho `Charts.tsx` (BMI/health/storage): progress ring thay progress bar phẳng, animate count-up số liệu — theo đúng phương pháp trong skill `dataviz` (bảng màu nhất quán sáng/tối, không dùng màu tuỳ tiện).
- **Command palette (⌘K)** tìm nhanh sự kiện/kỷ niệm/thành viên cho Con cháu — tận dụng đã có search sự kiện, mở rộng sang toàn cục (xem mục 5).

### 3.3 Nguyên tắc chung khi nâng cấp cả 2 nền tảng

1. **Ông bà không đổi bản chất** — dark mode, page transition phức tạp, icon set mới **không** áp cho `Elder*Screen`/`ElderHomePage` nếu làm tăng độ phức tạp thị giác; chỉ áp phần **không đổi hành vi** (ví dụ vẫn dùng icon Phosphor cho nút quen thuộc nhưng kích thước/độ tương phản y hệt hiện tại).
2. **Toast/Snackbar không thay thế xác nhận phá huỷ** — giữ dialog xác nhận rõ ràng cho xoá/huỷ, đúng heuristic an toàn.
3. **Không sửa 2 bảng màu gốc** (`Rule/01`, `Rule/02`) — chỉ **mở rộng thêm token** (dark variant, motion, icon-tint) theo đúng cấu trúc file đang có.
4. **Không thêm dependency tuỳ tiện** — mỗi thư viện mới (Reanimated, gesture-handler, framer-motion, lucide-react, phosphor icons) phải minh hoạ rõ giá trị (đã liệt kê ở trên), review kích thước bundle trước khi chốt.

---

## 4. Nâng cấp theo 4 tính năng lõi (thứ tự ưu tiên gốc trong `overview.md`)

### 4.1 Widget màn hình chính — **ưu tiên cao nhất, đang là điểm yếu lớn nhất**

- Hoàn thiện native module (đã có backend `widget_state` + cron 23:00) — đây là việc hạ tầng đã nằm trong `tasks/backlog/README.md` mục 1, **kế hoạch UI/UX này bổ sung phần thiết kế**: 2 layout widget nhỏ/vừa cho Android (Glance) và iOS (WidgetKit) theo đúng tông màu app (gradient xanh + glow), hiển thị: ảnh kỷ niệm mới nhất hoặc sự kiện sắp tới (fallback đã có ở backend) + 1 dòng nhắc giọng nói dạng chữ.
- Thiết kế trạng thái rỗng của widget (chưa có gia đình/sự kiện) — hiện `taido/ChucNang.md` chưa đề cập UI rỗng cho widget.

### 4.2 Dòng thời gian kỷ niệm

- Photo viewer nâng cấp (mục 3.1/3.2).
- **"Ngày này năm xưa"** (xem mục 5) gắn ngay đầu Timeline.
- Bổ sung **video ngắn** (giới hạn ví dụ 30–60s, nén phía client như ảnh) — gia đình hiện đại quay video nhiều hơn chụp ảnh tĩnh.
- **Bình luận/thả tim trên từng kỷ niệm** (không chỉ lời chúc) để tăng tương tác nhiều thế hệ.
- Grid ảnh dạng masonry + lightbox mượt hơn ở web (hiện là gì cần xác nhận, nhiều khả năng grid đều — masonry tạo cảm giác "sổ ảnh gia đình" hơn).

### 4.3 Lịch Âm & sự kiện

- Đã rất đầy đủ nghiệp vụ (9/9 tính năng theo `Commad.md`) — nâng cấp chủ yếu ở **trình bày**: animate chuyển tháng (vuốt trái/phải có parallax), chấm sự kiện màu rõ hơn theo phân loại (đã có phân loại màu/icon — tận dụng vẽ đẹp hơn).
- **Xuất `.ics`/đồng bộ Google Calendar** cho sự kiện giỗ/lễ — con cháu bận rộn có thể nhận nhắc ở app lịch quen thuộc, không phụ thuộc mở Golden Memories.

### 4.4 Lời chúc & sức khỏe

- Progress ring cho bước chân/nước/BMI (thay bar phẳng) — cảm giác "premium fitness app".
- Hoạt ảnh nhẹ khi hoàn thành mục tiêu ngày (confetti nhỏ, chỉ ở giao diện Con cháu; **không** ở Ông bà theo Rule 05).
- Lời chúc: thêm **voice message** (ông bà ít gõ chữ, ghi âm lời nhắn ngắn gửi con cháu) — tận dụng hạ tầng ghi âm đã có cho OCR/health, mở rộng sang audio message.

### 4.5 Trải nghiệm Ông bà — nâng cấp **trong khuôn khổ Rule 05**, không phá vỡ tối giản

- Phản hồi giọng nói khi thao tác thành công ("Đã lưu rồi nhé") — tận dụng server TTS Supertonic đã có, phát ngắn qua loa thay vì chỉ hiện chữ.
- Rung phản hồi (haptic) khi bấm nút chính — không cần đọc, tăng cảm giác "đã bấm trúng" cho người lớn tuổi.
- Nút gọi điện nhanh 1 chạm tới con cháu (dùng `Linking.openURL('tel:...')`, không cần backend mới) — rất hợp bối cảnh "ông bà nhớ cháu, bấm 1 nút gọi ngay".

---

## 5. Chức năng còn thiếu — đề xuất bổ sung

Sắp theo ưu tiên đề xuất (P0 = nên làm sớm nhất, giá trị cao/chi phí hợp lý):

| Ưu tiên | Chức năng | Vì sao nên có | Ghi chú kỹ thuật |
|---|---|---|---|
| **P0** | ✅ **IMPLEMENTED** — Trung tâm thông báo trong app (Notification Inbox) | Có push token backend nhưng không có nơi xem lại — thông báo bỏ lỡ là mất luôn | [`../../tasks/backlog/TASK-005.md`](../../tasks/backlog/TASK-005.md) — bảng `notifications` mới, badge chuông + màn danh sách 2 nền tảng, chỉ giao diện Con cháu |
| **P0** | ✅ **IMPLEMENTED** — "Ngày này năm xưa" (On this day) | Đúng lõi cảm xúc "Golden Memories", chi phí thấp (chỉ query `memories` theo ngày-tháng qua các năm) | [`../../tasks/backlog/TASK-004.md`](../../tasks/backlog/TASK-004.md) — 1 endpoint mới + card ở Home/Timeline, chỉ giao diện Con cháu |
| **P0** | Thay `Alert.alert`/`alert()` bằng Toast hệ thống | Nền tảng cho "cảm giác cao cấp" toàn app, không phải 1 màn hình riêng lẻ | Component dùng chung, áp dần theo màn hình |
| **P1** | ✅ **IMPLEMENTED** — Tìm kiếm toàn cục (kỷ niệm, sự kiện, thành viên, lời chúc) | Dữ liệu tích luỹ nhiều năm, tìm theo tên sự kiện thôi không đủ | [`../../tasks/backlog/TASK-007.md`](../../tasks/backlog/TASK-007.md) — dùng `LIKE` (chưa cần FULLTEXT/Elasticsearch ở quy mô hiện tại), ⌘K trên web + màn riêng trên app, chỉ Con cháu |
| **P1** | Video ngắn trong Timeline | Hành vi lưu kỷ niệm hiện đại đã chuyển nhiều sang video | Cần giới hạn thời lượng/dung lượng, tính vào quota lưu trữ hiện có |
| **P1** | ✅ **IMPLEMENTED** — Bình luận/thả tim trên từng kỷ niệm | Tăng tương tác nhiều thế hệ ngoài lời chúc | [`../../tasks/backlog/TASK-008.md`](../../tasks/backlog/TASK-008.md) — bảng `memory_comments`/`memory_reactions` mới, thả tim hiện cho cả 2 vai, bình luận chỉ Con cháu |
| **P1** | ✅ **IMPLEMENTED một phần (web)** — Xuất `.ics` / đồng bộ Google Calendar | Con cháu bận rộn không phụ thuộc mở app để nhớ giỗ | [`../../tasks/backlog/TASK-009.md`](../../tasks/backlog/TASK-009.md) — sinh `.ics` từ occurrence đã khai triển sẵn, đúng gợi ý. App di động và feed đăng ký (webcal) chưa làm — xem task. |
| **P1** | Khoá app bằng PIN/vân tay (App Lock) | App chứa ảnh riêng tư gia đình nhiều thế hệ, chưa có lớp bảo vệ khi mất điện thoại đã mở khoá | `react-native-keychain` + sinh trắc học hệ điều hành |
| **P2** | Voice message (ghi âm gửi lời nhắn) | Ông bà ngại gõ chữ; tận dụng hạ tầng audio đã có cho TTS/OCR | Upload audio ngắn như ảnh, phát bằng player đã dùng cho TTS |
| **P2** | ✅ **IMPLEMENTED (chỉ Con cháu)** — Onboarding tour lần đầu (coachmark 4 tính năng lõi) | Người dùng lần đầu không được dẫn dắt | [`../../tasks/backlog/TASK-010.md`](../../tasks/backlog/TASK-010.md) — overlay 4 bước, cờ MMKV/localStorage. Ông bà không cần — đã có `ElderSetupScreen`/`PermissionScreen` riêng. |
| **P2** | ✅ **IMPLEMENTED một phần** — "Năm nhìn lại" cuối năm (family year-in-review) | Giá trị cảm xúc rất cao, đúng thương hiệu | [`../../tasks/backlog/TASK-012.md`](../../tasks/backlog/TASK-012.md) — trang/màn tổng hợp trong app, chưa xuất PDF/chia sẻ ra ngoài |
| **P2** | ✅ **IMPLEMENTED** — Insight nhắc gắn kết ("Cháu X lâu chưa gửi lời chúc/ghé thăm") | Đúng tinh thần sản phẩm kết nối gia đình, nhắc nhẹ không phán xét | [`../../tasks/backlog/TASK-011.md`](../../tasks/backlog/TASK-011.md) — tính trực tiếp lúc gọi API (chưa cần job định kỳ riêng), chỉ admin gia đình thấy |
| **P3** | Cây gia phả trực quan (Family tree) | Danh sách thành viên hiện phẳng, gia đình nhiều thế hệ nên có sơ đồ quan hệ | UI phức tạp hơn, nên làm sau khi các mục trên ổn định |
| **P3** | Chế độ ngoại tuyến (offline-first cơ bản) | Ông bà ở vùng mạng yếu; cache đọc Timeline/Calendar + hàng đợi gửi khi có mạng lại | Chi phí kỹ thuật cao nhất trong danh sách, cân nhắc kỹ trước khi làm |

> Widget native, push thật, thanh toán thật (ZaloPay/VNPay), storage R2 production — **đã có trong `tasks/backlog/README.md`**, không lặp lại ở đây; kế hoạch này chỉ bổ sung phần **thiết kế** cho widget (mục 4.1) vì đó là phần chưa được tài liệu hoá ở đâu khác.

---

## 6. Lộ trình triển khai đề xuất

Không gắn ngày cụ thể (tuỳ tốc độ thực tế của người dùng/AI agent) — chia theo **giai đoạn phụ thuộc lẫn nhau**, không phải theo tuần:

**Giai đoạn A — Nền tảng thiết kế (làm trước, mọi thứ sau phụ thuộc vào đây)**
1. ✅ **IMPLEMENTED** — Toast/Snackbar 2 nền tảng (thay `Alert.alert`/`alert()` cho thông báo không cần xác nhận). Chi tiết: [`../../tasks/backlog/TASK-002.md`](../../tasks/backlog/TASK-002.md). Còn giữ nguyên `Alert.alert` cho dialog xác nhận phá huỷ, action-sheet nhiều lựa chọn, nội dung cần đọc kỹ, và 2 màn hình elder-facing (`ElderGreetingsScreen`, `PermissionScreen`) — đúng nguyên tắc mục 3.3.
2. ✅ **IMPLEMENTED (chỉ web)** — Bộ icon line thay emoji ở nav/nút hành động chính (`Icon.tsx`, tự vẽ SVG). App di động chưa làm, vẫn dùng emoji.
3. ✅ **IMPLEMENTED** — Mở rộng token: `motion.ts` (app) + dark token (web). Chi tiết: [`../../tasks/backlog/TASK-003.md`](../../tasks/backlog/TASK-003.md). Dark mode UI thật đã bật cho web (xem mục 10 bên dưới) — app di động vẫn chỉ có token, chưa bật UI.

**Giai đoạn B — Tính năng cảm xúc lõi (giá trị cao, chi phí vừa phải)**
4. ✅ **IMPLEMENTED** — "Ngày này năm xưa" ở Home + Timeline. Chi tiết: [`../../tasks/backlog/TASK-004.md`](../../tasks/backlog/TASK-004.md). Chỉ giao diện Con cháu — không gắn vào Ông bà (Rule 05).
5. ✅ **IMPLEMENTED** — Trung tâm thông báo trong app. Chi tiết: [`../../tasks/backlog/TASK-005.md`](../../tasks/backlog/TASK-005.md). Chỉ giao diện Con cháu — không gắn vào Ông bà (Rule 05).
6. ✅ **IMPLEMENTED một phần** — Nâng cấp photo viewer: pinch-to-zoom, pan khi zoom, vuốt xuống để đóng (ảnh thu nhỏ dần — "parallax" nhẹ), double-tap thả tim. Chi tiết: [`../../tasks/backlog/TASK-006.md`](../../tasks/backlog/TASK-006.md). Dùng `react-native-gesture-handler`/`react-native-reanimated` **đã có sẵn** trong dự án — không thêm dependency. **Chưa làm**: shared-element transition (thumbnail → ảnh toàn màn) — cần thêm thư viện mới (`react-native-shared-element` hoặc tương đương), để lại cho lượt sau khi được duyệt thêm dependency.

**Giai đoạn C — Mở rộng chức năng**
7. ✅ **IMPLEMENTED** — Tìm kiếm toàn cục. Chi tiết: [`../../tasks/backlog/TASK-007.md`](../../tasks/backlog/TASK-007.md).
8. ✅ **IMPLEMENTED một phần** — Bình luận/thả tim kỷ niệm xong, chi tiết: [`../../tasks/backlog/TASK-008.md`](../../tasks/backlog/TASK-008.md). Video ngắn trong Timeline **CHƯA làm** — cần thiết kế kỹ giới hạn thời lượng/dung lượng + ảnh hưởng quota lưu trữ trước khi code, để lại lượt sau.
9. ✅ **IMPLEMENTED một phần (web)** — Xuất `.ics`/đồng bộ lịch ngoài. Chi tiết: [`../../tasks/backlog/TASK-009.md`](../../tasks/backlog/TASK-009.md). App di động chưa làm (cần thư viện lưu file/share mới); feed đăng ký webcal chưa làm (cần token công khai, quyết định bảo mật riêng).
10. ✅ **IMPLEMENTED (web)** — Dark mode Con cháu, xem mục 3. App di động chưa làm (Reanimated theme switch khác cơ chế `darkMode: 'class'` của Tailwind).

**Giai đoạn D — Chiều sâu & khác biệt hoá**
11. Widget native (song song hạ tầng đã có trong backlog) — áp thiết kế mục 4.1.
12. App Lock, voice message. ✅ **Onboarding tour IMPLEMENTED** — chi tiết: [`../../tasks/backlog/TASK-010.md`](../../tasks/backlog/TASK-010.md).
13. ✅ **IMPLEMENTED** — "Năm nhìn lại" cuối năm ([`../../tasks/backlog/TASK-012.md`](../../tasks/backlog/TASK-012.md), chưa xuất PDF/chia sẻ ra ngoài) và Insight gắn kết ([`../../tasks/backlog/TASK-011.md`](../../tasks/backlog/TASK-011.md)).
14. Cây gia phả, offline-first (nếu còn dư địa).

Mỗi mục khi bắt đầu làm thật → tạo `tasks/backlog/TASK-XXX.md` theo format chuẩn, cập nhật `tasks/state/current-state.md`.

---

## 7. Nguyên tắc bất biến phải giữ khi thực hiện (đối chiếu `CLAUDE.md`)

1. Không trộn màu/quy ước giữa `src/` (xanh) và `web/` (ấm cam-vàng-sage) — mọi token mới đều **mở rộng**, không thay thế.
2. Ông bà không bao giờ thấy thanh toán/dung lượng — dark mode, toast, icon mới **không** được vô tình lộ thông tin này qua component dùng chung.
3. Không xoá ảnh khi downgrade — không tính năng nào ở trên được đổi hành vi này.
4. Không `any`, không class component, không hardcode màu — áp dụng cho mọi component/màn hình mới.
5. Mỗi tính năng làm trên 1 branch riêng theo tên tính năng, không commit thẳng `master`.
6. Rule 05 (UX Ông bà) là **giới hạn cứng** cho mọi hoạt ảnh/dark mode/icon mới — khi nghi ngờ, chọn phương án tối giản hơn cho màn hình elder.

---

## 8. Đo lường thành công

- **Định tính**: người dùng thật (gia đình dùng thử) nhận xét app "mượt hơn", "đẹp hơn", không còn thấy popup hệ điều hành khô khan.
- **Định lượng** (nếu có analytics sau này): tỷ lệ quay lại hàng ngày (đặc biệt sau khi có widget + "Ngày này năm xưa"), số lời chúc/bình luận gửi mỗi tuần, tỷ lệ hoàn thành onboarding tour.
- **Kỹ thuật**: không tăng thời gian tải màn hình chính (`npx tsc --noEmit && npm run build` sạch theo rule web hiện có), bundle size web tăng có kiểm soát khi thêm `framer-motion`/`lucide-react`.

## 9. Rủi ro & giảm thiểu

| Rủi ro | Giảm thiểu |
|---|---|
| Thêm quá nhiều animation làm máy yếu (đối tượng ông bà dùng máy cũ) giật lag | Test trên máy Android tầm trung/thấp trước khi merge; animation phức tạp chỉ áp giao diện Con cháu |
| Dark mode làm ảnh gia đình (vốn có tông màu ấm) hiển thị lệch tông trên nền tối | Thiết kế dark mode "ấm" (nâu than, không xám lạnh), test ảnh thật trước khi chốt |
| Thêm dependency (Reanimated, framer-motion, icon set) làm bundle phình, ảnh hưởng máy yếu/mạng chậm | Đo bundle trước/sau, ưu tiên thư viện tree-shakable, tuân rule "không thêm dependency trừ khi thật cần" |
| Tính năng mới (video, bình luận, voice message) đụng đến quota lưu trữ đã có luật rõ (Free/Premium/Family+) | Mọi tính năng lưu file mới phải cộng dồn vào `storage_used_bytes` hiện có, không tạo luồng quota riêng |
| Làm dở dang nhiều tính năng cùng lúc (đã có tiền lệ ở `tasks/active/current-task.md` — step counter chưa build thật) | Theo đúng lộ trình A→D, mỗi mục xong (VERIFIED) mới sang mục kế, không mở nhiều nhánh song song |

## 10. Bước tiếp theo đề xuất (LỊCH SỬ — xem mục 11 cho hướng hiện tại)

Bắt đầu **Giai đoạn A, mục 1** (Toast/Snackbar) — nền tảng thấp rủi ro nhất, giá trị cảm nhận rõ ngay, không đụng business logic nhạy cảm. Khi được duyệt, tạo `tasks/backlog/TASK-00X.md` tương ứng rồi triển khai trên branch riêng theo đúng quy tắc git của dự án.

(Đã xong toàn bộ Giai đoạn A→D liệt kê ở mục 0.1 — mục 11 dưới đây là hướng tiếp theo sau khi các tính năng lẻ đã có đủ.)

## 11. Giai đoạn E — Từ "tập hợp tính năng" thành "sản phẩm liền mạch" (2026-09-23)

Theo `/goal` người dùng: "chức năng đang hoàn toàn rời rạc và rất không ổn để đưa ra thực tế". Khác mục 0–10 (từng tính năng riêng lẻ đã đủ, code sạch) — vấn đề ở đây là **cách các tính năng liên kết/dẫn dắt nhau**, không phải thiếu tính năng.

**Đã làm trước khi hỏi AI**: audit code tĩnh (routing/error-handling sạch) + review logic sâu 7 tính năng "chưa verified" → tìm + sửa + verify (dữ liệu thật, dev cục bộ) **4 bug thật**: xuất `.ics` sự kiện quá khứ 404, Ông bà bình luận được dù thiết kế cấm, tìm kiếm/"Ngày này năm xưa" bỏ sót nội dung phạm vi dòng họ, ngày sự kiện lặp lại hiển thị sai trong tìm kiếm. Chi tiết: `tasks/state/current-state.md` mục "Nâng cấp toàn diện web...". Đã merge `master`, chờ xác nhận người dùng để merge `autodeploy`.

**Hỏi ChatGPT** (ngữ cảnh đầy đủ tech stack + tính năng đã có, xem hội thoại "Tóm tắt bối cảnh Golden Memories"): 5 thay đổi ưu tiên, nếu chỉ chọn 3:
1. **Trang chủ = "Hôm nay của gia đình"** — 1 feed tổng hợp (kỷ niệm mới, ai chưa uống thuốc, lời chúc mới, sự kiện hôm nay...), mỗi card dẫn thẳng vào hành động, không phải dashboard tĩnh rồi tự đi tìm.
2. **Hồ sơ 1 thành viên = điểm giao của mọi tính năng** — hiện chưa có trang tổng hợp riêng cho 1 người (kỷ niệm có họ, sự kiện quan trọng, lời chúc gửi/nhận, sức khỏe) — đây là "dây nối" giữa Timeline/Lịch/Lời chúc/Sức khỏe mà ChatGPT đánh giá là thay đổi kiến trúc quan trọng nhất.
3. **Onboarding tạo giá trị thật trong 5 phút** (tạo gia đình → thêm người thân → ngày quan trọng → kỷ niệm đầu tiên → mời người thân) thay vì tour giới thiệu tính năng suông — đã có onboarding tour (TASK-010) nhưng là tour giới thiệu, chưa phải luồng tạo dữ liệu thật.
4. Điều hướng theo mô hình gia đình (Trang chủ/Gia đình/Kỷ niệm/Lịch/Sức khỏe) thay vì liệt kê tính năng, giữ ngữ cảnh "đang xem ai" xuyên suốt màn hình.
5. **Đợt "Trust & Reliability"** xuyên toàn app: loading nhất quán, không hiện dữ liệu cũ sau request lỗi, upload có progress, empty state luôn gợi ý hành động tiếp theo, không có màn hình trắng khi API lỗi.

**Hỏi Gemini** (không lấy lại được nội dung đầy đủ do UI không ổn định lúc thao tác, nhưng lần trả lời đầu xác nhận cùng hướng): gọi đúng vấn đề là thiếu 1 "Xương sống Trải nghiệm" (Anchor Experience) — app hiện là "Super-App mini" (nhiều tiện ích rời) thay vì "Không gian gia đình" (Family Space) thống nhất — khớp với ý #1+#2 của ChatGPT.

**Ưu tiên triển khai tiếp theo** (theo đúng mức độ rủi ro tăng dần, mỗi mục 1 branch riêng, verify dữ liệu thật trước khi coi xong):
- **E1 (tiếp theo ngay)**: Trang Hồ sơ thành viên (web trước, `/family-group` đã có danh sách thành viên → thêm route `/member/:id` tổng hợp kỷ niệm có mặt, sự kiện quan trọng (sinh nhật/ngày giỗ nếu có), lời chúc gửi/nhận, sức khỏe nếu là Ông bà — tái dùng API đã có (`/memories`, `/events`, `/greetings`, `/health`) lọc theo member thay vì viết mới, tránh phình backend).
- **E2**: Nâng Trang chủ Con cháu thành feed "Hôm nay của gia đình" — gộp các card đang rải rác (kỷ niệm mới, insight gắn kết, on-this-day) + thêm card "Ông bà chưa ghi nhận sức khỏe hôm nay" (đã có API, thiếu UI ở home) + mỗi card link thẳng hành động.
- **E3**: Đợt Trust & Reliability — audit lại toàn bộ trạng thái loading/error/empty của các trang chính, ưu tiên trang nhiều người dùng nhất (Trang chủ, Kỷ niệm, Lịch).
- E4 (sau, cần quyết định lớn hơn): đổi cấu trúc điều hướng chính theo mô hình gia đình — ảnh hưởng rộng, để sau khi E1-E3 ổn.

## 12. Cập nhật tiến độ E1-E3 (2026-09-23, cùng đợt) + hỏi lại Gemini

E1 (TASK-027), E2 (TASK-028/030) và 1 đợt E3 (TASK-031→034: upload progress, dọn `confirm()` gốc trình duyệt ở 4 nơi, vá 2 chỗ cache `currentFamily` cũ còn sót) đã **xong và deploy production** — xem `tasks/state/current-state.md`. Đã hỏi lại ChatGPT: khuyến nghị tạm dừng phát triển tính năng mới ở đây, chuyển sang theo dõi hành vi/phản hồi người dùng thật trước khi làm tiếp (kiểm tra trực tiếp `visit_logs` production xác nhận: chưa có lượt dùng thật nào từ người dùng thật với các tính năng mới — còn quá sớm để có dữ liệu).

**Gemini** (lần đầu lấy được câu trả lời đầy đủ trong phiên, sau nhiều lần UI không ổn định) — hỏi "bước tiếp theo nên là gì để tăng gắn kết", gợi ý 2 ý:
1. Vòng lặp nhắc nhở chủ động (đẩy notification cho "Ngày này năm xưa"/kỷ niệm tuần này thay vì chỉ hiện thẻ thụ động ở Home) — **CHƯA làm**, xứng đáng cân nhắc riêng (đụng tới hệ thống notification, cần quyết định tần suất/nội dung).
2. Trang Hồ sơ thành viên (E1) nên có link "Xem tất cả khoảnh khắc do [Tên] đăng" dẫn tới Timeline lọc theo người đăng, thay vì chỉ lưới nhỏ cố định — **CHƯA làm, cố ý để lại cho đợt sau**: đây là tính năng mới (thêm bộ lọc vào `TimelinePage.tsx`), không phải bug fix, đi ngược khuyến nghị "tạm dừng tính năng mới" hiện tại của ChatGPT. Backend đã sẵn sàng (`uploaded_by` param đã thêm ở TASK-027), chỉ còn phần UI Timeline khi được duyệt làm tiếp.
