# 07 — Quy tắc, ràng buộc và hiện trạng cần biết khi thiết kế lại

> Đây là những điều **không đổi được nếu không bàn lại với nghiệp vụ/an toàn** (nguồn: `docs/project/requirements.md`, `Rule/05-ux-ong-ba.md`, `docs/project/family-tree-*.md`, code), cộng với những điểm lệch/dư thừa tìm thấy khi đối chiếu code. Mục "Câu hỏi mở" cuối file là các quyết định cần chủ dự án chốt trước khi vẽ.

## 1. Vai trò & quyền (ma trận)

| Hành động | Ông bà (`elder`) | Con cháu / Bố mẹ (`grandchild`/`parent`) | Quản trị gia đình (`admin`) | Trưởng họ (`group_admin`) |
|---|---|---|---|---|
| Xem trang chủ | `/elder-home` (tối giản) | `/home` (đầy đủ) | như con cháu | như con cháu |
| Tạo kỷ niệm, thêm ảnh, "Kể chuyện" | ✔ | ✔ | ✔ | ✔ |
| Thả cảm xúc | ✔ | ✔ | ✔ | ✔ |
| Viết bình luận | ✘ (đọc được, không có ô viết) | ✔ | ✔ | ✔ |
| Xoá kỷ niệm / ảnh | ✘ (giao diện không hiện nút) | người tạo (ảnh: người tải hoặc người tạo kỷ niệm) | ✔ mọi nội dung | — |
| Gói, thanh toán, dung lượng | ✘ không bao giờ thấy | ✔ | ✔ | — |
| Thêm người thân (tạo hộ tài khoản ông bà), đổi vai trò, xoá thành viên | ✘ | ✘ | ✔ | — |
| Tạo nhánh, thống kê dòng họ, xuất GEDCOM | ✘ | ✘ | ✘ | ✔ |
| Tìm kiếm toàn cục, thông báo, bản tin tuần, AI gia đình | ✘ ẩn | ✔ | ✔ | ✔ |
| Sửa cây dòng họ | chỉ tiểu sử + ảnh của chính mình (khi đã nhận nút) | như ông bà | quản trị nhánh: sửa nhánh mình | sửa toàn cây |

Vai trò dòng họ (`group_*`) độc lập với vai trò gia đình nhỏ: một người có thể là `member` ở nhánh nhưng `group_admin` của dòng họ.

Quy tắc chi tiết về kỷ niệm: tạo/thêm ảnh/ghi âm — mọi thành viên; sửa tiêu đề/mô tả — người tạo hoặc quản trị; xoá kỷ niệm/ảnh — như bảng trên và quản trị xoá của người khác thì người tạo được báo; bình luận — chỉ con cháu/bố mẹ ("là ông bà" = vai trò tài khoản `elder` **hoặc** vai trò gia đình `elder`). Quy tắc nằm ở một nơi: `web/src/utils/memoryPermissions.ts` (có test khớp server).

## 2. Luật UX cho Ông bà (bắt buộc — `Rule/05-ux-ong-ba.md`)

1. 1 thao tác = 1 hành động; việc quan trọng không bao giờ cần 2 bước.
2. Chữ tối thiểu 18sp ở chế độ ông bà (thường 14sp); trợ lý trả lời ≥ 22 px **và** đọc thành tiếng.
3. Nút bấm tối thiểu 56×56 (nút Gọi 115 của trợ lý ≥ 64 px).
4. Tương phản ≥ 4.5:1 (WCAG AA). Nút "Đã uống" dùng xanh (5,4:1); cam thương hiệu chỉ đạt 3,6:1 nên chỉ dùng cho chữ ≥ 24 px đậm.
5. Không menu nhiều tầng (tối đa 2 cấp); luôn có nút Back rõ ràng, không phụ thuộc cử chỉ vuốt.
6. Ngôn ngữ ấm áp, không từ kỹ thuật/cảnh báo lạnh lùng.
7. Không bao giờ hiển thị thanh toán/dung lượng/gói cước/CTA nâng cấp cho ông bà.
8. Trang "Hôm nay" **phẳng**: mỗi việc một thẻ lớn, không emoji làm icon, không hero/gradient/animation rườm rà.
9. "Kể chuyện": ba bước, mỗi bước MỘT nút to; không tự lưu; văn bản nhận dạng luôn sửa được; lỗi báo ấm áp.
10. Trợ lý hỏi–đáp **không** tư vấn liều thuốc, chẩn đoán hay hứa chữa; chỉ nhắn con cháu khi ông bà bấm đồng ý; tình huống nguy hiểm hiển thị nổi + nút Gọi 115.
11. Ghi dữ liệu sức khoẻ không được "giả thành công": cập nhật lạc quan phải hoàn lại + báo lỗi khi API thất bại.
12. Ông bà không tự đăng ký bằng email; vào bằng link/QR một lần (`/pair`), trang chỉ có MỘT nút to.

## 3. Gói, giới hạn & thanh toán

| Gói | Giá/tháng | Dung lượng | Thành viên | Ghi chú |
|---|---|---|---|---|
| Miễn phí (`free`) | 0 | 500 MB | 1 | ≤ 3 sự kiện/tháng, BMI & nhắc thuốc cơ bản |
| BASIC (`basic`) | 129.000đ | 2 GB | 3 | ≤ 10 sự kiện/tháng |
| PREMIUM (`premium`) | 179.000đ | 10 GB | 6 | sự kiện không giới hạn, sức khoẻ nâng cao + cảnh báo |
| FAMILY+ (`family_plus`) | 249.000đ | 50 GB | 12 | đại gia đình nhiều thế hệ |

- Giá/dung lượng ở `web/src/config/constants.ts` (`PLANS`) chỉ để **hiển thị**; số tiền thật tính ở server (`PLAN_META` trong `server/src/routes/subscription.ts`) — đổi một nơi phải đổi cả hai.
- Beta: khi `PAYMENTS_ENABLED` tắt, mọi gia đình có hạn mức FAMILY+ và trang gói hiện "Sắp ra mắt". Khi bật lại, gia đình vượt hạn mức chỉ bị chặn thêm, **không bị xoá**.
- Hết hạn: về Free ngay, không có thời gian ân hạn. Downgrade: ảnh cũ giữ nguyên, chỉ khoá upload mới khi đầy.
- Thanh toán duy nhất hiện tại: **PayOS — chuyển khoản MB Bank (QR)**. Chỉ con cháu thấy.
- Giới hạn khác: ảnh ≤ 15 MB/tệp (nén ở client: thumbnail 200 px + bản 1080 px); hằng số client `LIMITS.maxFamilyMembers = 20` (trần thật theo gói: 1/3/6/12); phân trang mặc định 20.

## 4. Cờ tính năng (phải thiết kế được cả trạng thái tắt)

`GET /auth/config`: `sms_login_enabled`, `email_login_enabled`, `google_login_enabled`, `payments_enabled`, `family_tree` (+ `family_tree_beta`), `ai` (soạn nháp lời chúc, gợi ý tiêu đề/mô tả từ ảnh, diễn đạt bản tin tuần). Cây dòng họ mặc định **tắt** ở production (bật theo dòng họ thử nghiệm hoặc toàn bộ). AI bật/tắt theo từng gia đình do quản trị.

## 5. Riêng tư & che dữ liệu

- Sức khoẻ ông bà chỉ hiện cho con cháu khi ông bà đồng ý (`share_health`, phạm vi `family`/`group`); UI cần trạng thái "Đã tắt chia sẻ".
- Nội dung (kỷ niệm/sự kiện) có phạm vi `family` (mặc định) hoặc `group` (cả dòng họ — giỗ tổ, họp mặt).
- Cây dòng họ: **người đang sống bị che** với người không đủ quyền (chỉ năm sinh; ẩn âm lịch, tiểu sử, nơi an táng, biệt danh); chính chủ chỉ sửa tiểu sử + ảnh; admin hệ thống không có đường đọc cây; `/tree` tối đa 500 nút/lần (`truncated`); ghi tối đa 300 lần/10 phút/người/dòng họ; nhập ≤ 5.000 người / 5 MB; ngày khuyết (chỉ năm / năm-tháng) và âm lịch lưu đúng như có, không bịa.
- Ảnh đơn thuốc chỉ dùng nhận dạng, không lưu trên hồ sơ sức khoẻ.
- Token ghép ông bà nằm ở URL fragment (không lọt Referer/log).

## 6. Lịch Âm (nghiệp vụ bắt buộc)

Lưu **cả** `solar_date` và `lunar_month` + `lunar_day` + `is_leap_month`; cron 23:00 hằng đêm tính ngày Dương của năm hiện tại để nhắc. Form phải cho nhập theo Dương **hoặc** Âm (kèm tháng nhuận) và hiển thị cả hai.

## 7. Hạ tầng giao diện hiện có (để biết đang kế thừa gì)

- **Token màu** (`web/src/config/theme.ts` — nguồn duy nhất; `tailwind.config.ts` chỉ ánh xạ): cam thương hiệu `#E25C31` (hover `#C14A24`; nền hồng đào `#F9DED6`; viền `#F4C4B5`), vàng `#B45309`/`#FEF3C7`, xanh sage `#2F6B44`/`#DCEEDF`, nền trang `#F3F3F3`, thẻ `#FFFFFF`, viền `#EBD8CB`, chữ `#000`/`#343434`/`#4C4C4C`; trạng thái success `#027A48`, danger `#BA1A1A`/`#FFDAD6`, warning `#B45309`, info `#0EA5E9`. Thang `warm-50…950` thay slate/gray.
- **Hình khối:** bo góc thẻ 23 px (`rounded-card`), đổ bóng `card` = `0 12px 36.7px -18px rgba(0,0,0,.25)`; font Montserrat Alternates; tiêu đề trang cam 26 px SemiBold.
- **Chuyển động:** các animation `fade-in`, `slide-up`, `slide-right`, `scale-in/out`, `pop-in`… (`tailwind.config.ts`), `PageTransition`, `Reveal`, `CountUp`; trang ông bà phải bỏ trang trí chuyển động thừa.
- **Bộ icon:** tự vẽ SVG (`components/Icon.tsx`, `iconData.ts`, kiểu Phosphor regular/fill); không dùng emoji làm icon ở trang ông bà.
- **Component dùng chung** (`web/src/components`): Button, Input, Card, Modal, ConfirmModal, Badge, Avatar/AvatarUploader, Icon, EmptyState, Spinner/PageLoader, Toast, PageHeader, Charts, LazyImage, HeaderBanner/HeaderPicker, TopBar, RightPanel, NotificationBell, GlobalSearchModal, OnboardingTour, InstallCard, UpgradePrompt, OfflineBanner, VoiceRecorder, QrScanner/PairQr/PairingShare, các thẻ nghiệp vụ (TodayTasks, OnThisDayCard, VoiceReminderCard, HealthConsentCard, HealthSharingToggle, DigestToggle, AiSettingsCard, GreetingDraftPanel, MemoryEditCard, MemoryAudioSection, EngagementInsightCard, GettingStartedChecklist), `chat/` (ChatBubble, ChatComposer), `familyTree/` (TreeCanvas, PersonCard, PersonForm, PersonPicker, AddRelativeModal/Menu, BulkPasteImport, GedcomImport, ExportDialog, PartialDateField, ElderTreeView, PersonQuickPanel, TreeToolbar, MemoryPeopleSection), `public/` (PublicLayout, PhoneMockup).
- **Trình duyệt:** CSP chặn script/inline script (`security-headers.conf`) — không dùng `<script>` nội tuyến; font tự host; ảnh `https:`/`data:`/`blob:`.
- **PWA:** manifest + service worker chỉ cho Web Push (không cache offline); trang `offline.html`.

## 8. Hiện trạng cần chú ý (tìm thấy khi đối chiếu code)

- **Quy mô:** 60 route web chính, 197 endpoint API, 47 bảng DB.
- **Trang nặng** (dòng code lớn → nhiều trách nhiệm trên một màn hình): `/calendar` (703 dòng, 6 lời gọi API); `/home` (694 dòng, 20 lời gọi API); `/health/medications` (662 dòng, 12 lời gọi API); `/health/bmi` (586 dòng, 9 lời gọi API); `/memories/:id` (506 dòng, 19 lời gọi API); `/calendar/event/:id` (429 dòng, 15 lời gọi API); `/family-tree` (424 dòng, 24 lời gọi API); `/family-group` (415 dòng, 7 lời gọi API); `/elder-home` (397 dòng, 7 lời gọi API); `/family-tree/people/:pid` (397 dòng, 34 lời gọi API).
- **Tệp trang tồn tại nhưng không có route:** `web/src/pages/settings/PrivacyPolicyPage.tsx`, `web/src/pages/settings/SupportPage.tsx`, `web/src/pages/settings/TermsPage.tsx` (Cài đặt trỏ tới `/privacy`, `/terms`, `/support` công khai thay vào đó).
- **Một component cho hai route:** `ChatPage` phục vụ `/greetings/family` và `/greetings/:userId`; `/memories` và `/memories/create` chỉ là chuyển hướng; `/memories?person=` còn dùng `TimelinePage` cũ.
- **Quản lý thành viên** đã gộp "Dòng họ" và "Thành viên" ra khỏi Cài đặt vào `/family-group` (ADR-0014). Lưu ý: API đổi vai trò/xoá thành viên và cấp lại link ghép ông bà **có ở server nhưng không trang web nào gọi** (xem danh sách bên dưới) — thiết kế mới cần quyết định có giao diện cho các thao tác này không.
- **Route không bọc guard ở router nhưng cần đăng nhập:** `/profile-setup`, `/create-family`, `/join-family`, `/subscription/result` (trang tự xử lý trạng thái).
- **`/elder-home` không có guard chặn con cháu** (chỉ `/home` chặn ông bà).
- **Lời gọi client không khớp route server nào** (cần kiểm tra khi viết lại API client): không có.
- **Endpoint server chưa thấy trang web nào gọi** (23; thường dành cho app di động, widget, webhook hoặc tính năng chưa nối giao diện): `POST /v1/families/:fid/elders/:uid/pairing`, `POST /v1/families/:fid/invite-code/regenerate`, `PUT /v1/families/:fid/members/:mid`, `DELETE /v1/families/:fid/members/:mid`, `GET /v1/families/:fid/engagement-insight`, `POST /v1/family-groups/:gid/persons/sync-calendar`, `POST /v1/family-groups/:gid/persons/:pid/children`, `GET /v1/family-groups/:gid/tree/path`, `GET /v1/families/:fid/memories/calendar-dots`, `GET /v1/families/:fid/memories/search`, `PUT /v1/families/:fid/events/:eid`, `GET /v1/families/:fid/categories`, `POST /v1/families/:fid/categories`, `PUT /v1/families/:fid/categories/:cid`, `DELETE /v1/families/:fid/categories/:cid`, `GET /v1/families/:fid/widget`, `GET /v1/greetings/sent`, `POST /v1/greetings/mark-all-read`, `GET /v1/health/medications/logs`, `GET /v1/health/medications/logs/:logId/voice`, `POST /v1/health/prescriptions/scan`, `DELETE /v1/health/prescriptions/:scanId`, `DELETE /v1/notifications/:id`.
- **Hai entry web khác** (admin, thiệp) dùng phiên và axios riêng, không chia sẻ code trang với web chính.
- **Ứng dụng di động** (`src/screens`: calendar, greetings, health, home, notifications, onboarding, search, settings, setup, subscription, timeline) dùng cùng API nhưng nằm ngoài phạm vi tài liệu này; nếu thiết kế lại phải chốt có đồng bộ 2 nền tảng không (xem câu hỏi mở).

## 9. Câu hỏi mở cần chủ dự án chốt trước khi thiết kế

1. Phạm vi: chỉ **web** (web chính + admin + thiệp) hay cả **app di động** (React Native, `src/screens`)?
2. Giữ khung hiện tại (thanh bên cam + panel phải theo Figma) hay đổi hẳn mô hình điều hướng (vd. điều hướng dưới cho mọi kích thước)?
3. Giữ nhận diện "Ấm Gia Đình" (cam `#E25C31`, logo Gm mới) và font Montserrat Alternates, hay đổi?
4. Ông bà: giữ MỘT trang "Hôm nay" phẳng như luật hiện tại, hay thêm trang thứ hai (Ảnh/Lời chúc dành riêng)?
5. Cây dòng họ đang tắt ở production — thiết kế lại có coi là tính năng chính (bật mặc định) không?
6. Chế độ tối đã gỡ — có muốn đưa lại trong thiết kế mới không?
7. Mức ưu tiên giữa các nhóm màn hình (đề xuất thứ tự: Trang chủ con cháu → Ông bà "Hôm nay" → Lịch/Sự kiện → Ảnh/Kỷ niệm → Lời chúc → Sức khoẻ → Gia đình/Cây → Gói → Public).
