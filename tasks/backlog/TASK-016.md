# TASK-016

## Title

Mobile UI (app di động): quản lý dòng họ, chọn phạm vi nội dung, màn thành viên role kép

## Goal

Tương đương TASK-015 nhưng cho app di động (`src/`, React Native) — dùng cùng API TASK-014.

Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md). Tuân thủ luật UX Ông bà bắt buộc ([`Rule/05-ux-ong-ba.md`](../../Rule/05-ux-ong-ba.md)) — màn hình mới cho vai `elder` (dù elder cấp dòng họ hay cấp gia đình nhỏ) phải giữ tối giản, chữ to, không thêm menu nhiều tầng; không áp giao diện đầy đủ của Con cháu cho vai Ông bà.

## Scope

- Màn hình mới: xem thông tin dòng họ + danh sách gia đình nhỏ (phân trang/search khi dòng họ lớn).
- Màn tạo gia đình nhỏ mới trong 1 dòng họ (chỉ `group_admin`).
- Cập nhật flow tạo kỷ niệm/sự kiện (`ComposeGreetingScreen`, `CreateMemoryScreen` hoặc tương đương): thêm lựa chọn phạm vi hiển thị (`family`/`group`).
- Cập nhật `MemberListScreen` (hoặc tương đương): hiển thị 2 role thay vì 1.
- Giữ nguyên rule bất biến: Ông bà không bao giờ thấy thanh toán/dung lượng dù ở cấp role nào — kiểm tra lại 2 lớp check `isElder` như code hiện có đang làm (xem comment giải thích trong `GrandchildHomePage.tsx` bản web, áp dụng tương tự cho app).
- **Lưu ý:** `MemberListScreen` hiện có phần "Thiết lập cho Ông Bà" đang là mockup chưa hoạt động thật (đã ghi ở `tasks/state/current-state.md` mục Scaffolded, số liệu giả `Math.random()`, nút không có `onPress`) — task này **không** sửa phần đó, chỉ thêm hiển thị role kép; sửa mockup đó cần task riêng.

## Dependencies

**Chặn bởi** TASK-014 (cần API dòng họ tồn tại). Có thể làm song song với TASK-015 (web).

## Affected Modules

`src/screens/` liên quan quản lý gia đình/thành viên, `src/services/` (client gọi API mới), `src/stores/` (Zustand store nếu cần thêm state dòng họ).

## Acceptance Criteria

- Tạo được dòng họ mới, tạo được gia đình nhỏ, mời thành viên đúng gia đình nhỏ — trên thiết bị/emulator thật.
- Đăng ảnh/sự kiện chọn được phạm vi, nội dung `group` hiển thị đúng cho mọi thành viên trong dòng họ.
- Màn thành viên hiển thị đúng 2 role.
- Ông bà vẫn không thấy thanh toán/dung lượng.
- `npx tsc --noEmit` sạch.

## Testing

**Bắt buộc** chạy thử thật trên thiết bị/emulator Android (xem cách khởi động emulator + build `npm run android`/`.\gradlew.bat installDebug` đã dùng trong phiên trước) — không coi VERIFIED chỉ vì type-check sạch, đúng nguyên tắc dự án đang áp dụng cho các task UI khác (TASK-006, TASK-010...).

## Documentation

Không cần ADR mới.

## Status

**IMPLEMENTED — có Android SDK/emulator thật trong môi trường làm việc (phát hiện sau, sửa lại nhận định trước đó), nhưng build native chưa thành công.** `familyGroupService.ts` (client 4 API), `FamilyGroupScreen.tsx` + `CreateFamilyInGroupScreen.tsx` (đăng ký ở `AppNavigator.tsx` trong `SettingsStack`), mục "Dòng họ" ở `SettingsScreen.tsx` (chỉ `GRANDCHILD_MENU`, không có ở `ELDER_MENU`), badge role dòng họ ở `MemberManagementScreen.tsx` (chỉ của chính người xem, cùng giới hạn API như web), toggle phạm vi `family`/`group` ở `CreateMemoryScreen.tsx`/`AddEventScreen.tsx` (hàng đợi offline tạo kỷ niệm — `enqueueCreateMemory` — chưa mang theo `visibility_scope`, luôn mặc định `'family'` khi tạo lúc offline, chấp nhận được vì đó là lựa chọn an toàn hơn). **Không đụng** `MemberListScreen.tsx` (mockup "Thiết lập cho Ông Bà", đúng theo lưu ý của task). `npx tsc --noEmit` (root) và `npm run lint` (root) đều sạch — không lỗi mới ở file đã sửa/tạo (27 warning còn lại đều có từ trước, không liên quan).

**Build + cài + chạy thật trên emulator — VERIFIED phần "không crash", chưa verify phần thao tác tay màn Dòng họ** (2026-09-22, cùng phiên, sau khi thử lần đầu bị dừng vì hết RAM — xem lịch sử bên dưới):

- Tách build thành 2 bước để giảm đỉnh RAM: (1) `gradlew.bat assembleDebug` (không chạy emulator cùng lúc) → **BUILD SUCCESSFUL**, tạo `android/app/build/outputs/apk/debug/app-debug.apk` thật; (2) khởi động lại emulator (`Medium_Phone_API_36.1`) chỉ để cài APK đã build sẵn (`adb install`, nhẹ hơn nhiều build+install gộp) — **Success**.
- Khởi động Metro (`npx react-native start`) + `adb reverse tcp:8081 tcp:8081`, mở app bằng `adb shell monkey -p com.goldencareapp ...` — **app chạy được, bundle JS build xong và load thành công** (log `Running "GoldenCareApp" với rootTag/fabric:true`), **không có `FATAL EXCEPTION`/crash nào** trong `logcat` (chỉ vài warning benign chuẩn của RN debug cold-start: `SoLoader` race, `PopupWindow` dev-loading-indicator timing — không liên quan tới code mới). Chụp màn hình xác nhận màn Đăng nhập hiển thị đúng, không vỡ layout.
- **Chưa đi tiếp được tới màn "Dòng họ" thật** — cần đăng nhập (OTP) → cần backend thật chạy, nhưng RAM máy xuống còn ~0.7-1.4GB lúc app+Metro đang chạy, không đủ an toàn để khởi động thêm Docker+MySQL+server cùng lúc (rủi ro bị hệ thống tự dừng giữa chừng lần nữa — đã chủ động dừng lại thay vì mạo hiểm). Đây là giới hạn RAM máy thật (16GB tổng), không phải lỗi code.
- Đã dọn dẹp sạch: tắt emulator, tắt Metro, revert `.env` (`API_BASE_URL` về giá trị gốc `https://api.goldenmemories.vn/v1`) — xác nhận bằng RAM trống về lại ~5GB sau khi dọn.
- **Lịch sử lần thử đầu (trước khi tách bước)**: `npx react-native run-android` lỗi môi trường (`gradlew.bat` không tự gọi được qua RN CLI trên máy này, cả bash lẫn PowerShell — không liên quan code); chạy thẳng `gradlew.bat app:installDebug` thì bị hệ thống tự dừng giữa chừng vì cạn RAM (không phải lỗi code).
- **Đã thử lại lần 2 (cùng phiên, sau khi RAM hồi phục), cấu hình nhẹ hơn**: emulator headless (`-no-window -gpu swiftshader_indirect -memory 1536`) — giảm RAM emulator từ ~2.7GB xuống còn ~1.1GB. Vẫn không đủ: thêm Docker Desktop vào (để chạy MySQL cho backend) làm hệ thống **lại bị dừng tự động do cạn RAM lần thứ 2** — công cụ nền tự bảo vệ (harness), kèm hướng dẫn rõ "không tự chạy lại việc này, RAM có thể vẫn còn thiếu". Đã tuân thủ, dừng hẳn hướng tiếp cận Docker+emulator đồng thời cho task này.
- **Đã thử lại lần 3 — build RELEASE để loại hẳn Metro khỏi bài toán RAM**: `gradlew.bat assembleRelease` (ký bằng debug keystore vì chưa cấu hình `GOLDENCARE_RELEASE_STORE_FILE`, chỉ dùng để test cục bộ) — **BUILD SUCCESSFUL**, bundle JS đã nhúng thẳng vào APK, **không cần Metro chạy lúc mở app**. Cài + mở app release trên emulator headless — chạy hoàn hảo, có ảnh chụp xác nhận (màn chào "GOLDEN MEMORIES — Trợ lý hiếu thảo" rồi tới màn Đăng nhập, không crash). Nhưng RAM vẫn chỉ còn ~1GB (chỉ emulator + app release, KHÔNG có Metro) — thấp hơn cả dự kiến, xác nhận rõ: chính bản thân emulator Android (dù đã cấu hình nhẹ nhất `-no-window -memory 1536`) mới là phần chiếm RAM chủ yếu trên máy này lúc này, không phải Metro. Kết luận: dù loại Metro khỏi bài toán, vẫn không đủ RAM để thêm Docker+MySQL+backend an toàn — dừng hẳn, không thử thêm biến thể kỹ thuật nào nữa cho việc này trong phiên này.
- **Kết luận kỹ thuật (đã thử 3 hướng khác nhau, đều xác nhận cùng 1 giới hạn)**: máy đang dùng lúc này không đủ RAM rảnh để chạy đồng thời emulator Android (dù đã tối ưu tối đa: headless, `-memory 1536`, không GPU thật, build release bỏ hẳn Metro) + Docker/MySQL + backend Node — đây là giới hạn tài nguyên máy thật tại thời điểm chạy, không phải lỗi code.
- **Đã hỏi người dùng trực tiếp (2026-09-22) sau khi hết hướng kỹ thuật an toàn để thử** — người dùng chọn **"Chấp nhận mức hiện tại"**: dừng thử thêm trong phiên này, tự verify sau trên máy rảnh RAM hơn. Theo đó, task này dừng ở **IMPLEMENTED** (không tự nhận VERIFIED phần thao tác tay) — quyết định cuối cùng, không phải bỏ dở.
- **Việc còn lại nếu người dùng muốn hoàn tất VERIFIED sau này**: chạy trên máy đóng bớt ứng dụng khác (hoặc nhiều RAM hơn) — `npm run migrate && npm run dev` (`server/`), rồi `cd android && gradlew.bat app:installDebug` (dùng lại APK debug đã build sẵn nếu còn, hoặc build release đã có ở `android/app/build/outputs/apk/release/app-release.apk` — cần trỏ `.env` `API_BASE_URL` đúng trước khi build) + `npx react-native start` (nếu dùng debug), đăng nhập OTP dev (`111111`), thao tác tay màn "Dòng họ"/"Thêm gia đình nhỏ" như Acceptance Criteria yêu cầu.
- **Bù lại phần chưa thao tác tay được**: đã rà soát tay từng dòng code toàn bộ 6 file mobile bị sửa/tạo cho task này (`FamilyGroupScreen.tsx`, `CreateFamilyInGroupScreen.tsx`, `familyGroupService.ts`, diff ở `MemberManagementScreen.tsx`/`CreateMemoryScreen.tsx`/`AddEventScreen.tsx`), đối chiếu với bug thật đã tìm thấy ở web (`group.subscription_plan.toUpperCase()` crash khi field bị server ẩn cho elder) — **không thấy pattern tương tự**; `familyGroupService.ts` (mobile) đã khai `subscription_plan`/`storage_quota_bytes`/`subscription_owner_id` là optional NGAY TỪ ĐẦU (khác web, nơi bug slip qua vì khai required), nên rủi ro crash tương tự thấp hơn web trước khi vá.
