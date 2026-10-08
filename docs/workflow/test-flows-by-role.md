# Kịch bản kiểm thử chức năng theo vai trò — Golden Memories (web)

> **Dùng để:** chủ dự án tự test từng chức năng bằng tay, theo từng vai trò. Mỗi dòng là một ca kiểm thử: làm đúng các bước, so với **kết quả mong đợi**, tick ☐ → ✅ (đạt) / ❌ (lỗi — ghi theo mẫu ở mục 15).
> **Phạm vi:** web (`goldenmemories.vn`, trang quản trị `adminexe.goldenmemories.vn`). App di động đang tạm dừng nên chưa có trong tài liệu này.
> **Nguồn:** viết từ code ở `master` (2026-10-08). Nếu một kết quả mong đợi không khớp thực tế, đó có thể là lỗi **hoặc** tài liệu cũ — ghi lại để đối chiếu.
> Tài liệu liên quan: [family-tree-user-guide.md](../project/family-tree-user-guide.md), [family-tree-permissions.md](../project/family-tree-permissions.md), [family-tree-rollout.md](../project/family-tree-rollout.md), [requirements.md](../project/requirements.md).

---

## 0. Đọc trước khi test

### 0.1 Môi trường

| Môi trường | Địa chỉ | Dùng khi | Lưu ý |
|---|---|---|---|
| **Production** | web `https://goldenmemories.vn`, API `https://api.goldenmemories.vn/v1`, quản trị `https://adminexe.goldenmemories.vn` | kiểm tra bản thật | Dữ liệu thật; **thanh toán thật** (PayOS) — đừng bấm trả tiền khi chỉ test. Đăng nhập **bằng email (mã/ link) hoặc Google**: API trả lỗi *"Đăng nhập bằng số điện thoại chưa khả dụng"* nếu SMS chưa cấu hình. |
| **Local (dev)** | `server`: `npm run dev` (cổng 3000) · `web`: `npm run dev` (cổng 5175) · quản trị: `npm run dev:admin` (cổng 5176) | test nhiều tài khoản/vai trò thoải mái | Cần MySQL local + `npm run migrate`. OTP dev là **`111111`** khi `ALLOW_DEV_OTP=1` (chỉ dev); email/OTP in ra terminal server khi `*_PROVIDER=console`. Cờ thanh toán tắt ⇒ mọi gia đình có hạn mức như gói Family+ (không bị chặn số thành viên). Dữ liệu mẫu: `npm run seed`, `npm run seed:fake-users`. |

> ⚠ **Hạn mức gói trên production:** `PAYMENTS_ENABLED=1` ⇒ gia đình mới ở gói **Miễn phí = tối đa 1 thành viên**. Người thứ 2 vào bằng mã mời sẽ bị chặn (xem ca FAM-07). Muốn test nhiều người/vai trò **đừng làm trên gia đình mới ở production** — dùng môi trường local, hoặc dùng dòng họ demo **Taido** (đã có 12 thành viên).

### 0.2 Bộ tài khoản test (tạo trước)

| Mã | Vai trò | Cách có tài khoản | Quyền cốt lõi |
|---|---|---|---|
| **K** | **Khách** (chưa đăng nhập) | mở trình duyệt ẩn danh | chỉ trang công khai |
| **A** | **Con cháu — quản trị gia đình + trưởng họ** | đăng nhập, chọn *Con cháu*, **tạo gia đình** (tự thành `admin` gia đình và `group_admin` dòng họ) | toàn quyền gia đình/dòng họ của mình |
| **B** | **Con cháu — thành viên thường** | đăng nhập, chọn *Con cháu*, **nhập mã mời** của A | dùng tính năng, không quản trị |
| **C** | **Bố mẹ** | đăng nhập, chọn *Bố mẹ*, nhập mã mời | **giống Con cháu** (mọi kiểm tra quyền chỉ so với "ông bà") |
| **D** | **Ông bà — tài khoản do con cháu tạo hộ** (`is_managed`) | A vào **Thêm ông bà** → quét QR/mở link `/pair` | giao diện tối giản, không thanh toán/quản trị |
| **E** | **Ông bà — tự đăng ký** | đăng nhập, chọn *Ông bà*, nhập mã mời | như D nhưng có email/SĐT riêng |
| **F** | **Người ngoài** | tài khoản có gia đình **khác** (hoặc chưa có gia đình) | không được thấy dữ liệu gia đình A (ca âm tính) |
| **G** | **Quản trị nhánh khác cùng dòng họ** | A tạo **nhánh mới** trong dòng họ; người khác tham gia nhánh đó làm `admin` | dùng cho cây dòng họ + dòng họ |
| **AD1 / AD2** | **Quản trị hệ thống** (toàn quyền / chỉ xem) | cấu hình qua `.env` — mật khẩu lấy từ `info/credentials.md` (ngoài repo) | trang `adminexe` |

Ba lớp vai trò **không** trộn nhau: (1) vai trò **tài khoản** `users.role` ∈ {Con cháu, Bố mẹ, Ông bà} — **không đổi được sau khi đã vào gia đình**; (2) vai trò **trong gia đình** `family_members.role` ∈ {admin, member, elder}; (3) vai trò **dòng họ** `group_members.role` ∈ {group_admin, group_elder, group_member}.

### 0.3 Ma trận quyền tóm tắt (đối chiếu khi test)

| Chức năng | K | A (admin) | B/C (thường) | D/E (ông bà) | F (ngoài) |
|---|---|---|---|---|---|
| Trang chủ Con cháu `/home` | ✗ | ✅ | ✅ | ✗ → chuyển `/elder-home` | ✗ |
| Trang chủ Ông bà `/elder-home` | ✗ | ✅ (xem) | ✅ (xem) | ✅ | ✗ |
| Gói đăng ký / thanh toán / lịch sử giao dịch | ✗ | ✅ | ✅ | **✗ (ẩn + chặn ở server)** | ✗ |
| Mã mời: xem / **tạo lại** | ✗ | ✅ / ✅ | xem ✅ / tạo lại ✗ | ✗ | ✗ |
| Đổi vai trò / xoá thành viên / thêm ông bà | ✗ | ✅ | ✗ | ✗ | ✗ |
| Tạo nhánh mới, thống kê dòng họ (`group_admin`) | ✗ | ✅ | ✗ | ✗ | ✗ |
| Tạo kỷ niệm, ảnh | ✗ | ✅ | ✅ | ✅ (kể chuyện) | ✗ |
| Sửa kỷ niệm | ✗ | người tạo **hoặc** admin | người tạo | người tạo | ✗ |
| **Xoá** kỷ niệm | ✗ | ✅ **mọi** kỷ niệm của gia đình mình | chỉ người tạo | server cho (của mình) nhưng **giao diện không hiện nút** | ✗ |
| Bình luận kỷ niệm | ✗ | ✅ | ✅ | **✗** (ẩn ô viết; server 403) — vẫn **đọc** được | ✗ |
| Ghi âm "Kể chuyện" | ✗ | ✅ | ✅ | ✅ | ✗ |
| Sửa chữ của bản ghi âm | ✗ | ✅ | ✅ | chỉ bản **của mình** | ✗ |
| Xoá bản ghi âm | ✗ | ✅ (admin) | chỉ của mình | chỉ của mình | ✗ |
| Tạo/sửa/xoá sự kiện lịch công khai | ✗ | ✅ | ✅ | ✅ | ✗ |
| Sự kiện **riêng tư** | ✗ | chỉ người tạo thấy/sửa | chỉ người tạo | chỉ người tạo | ✗ |
| Xem sức khỏe/thuốc của người khác | ✗ | cùng gia đình **và** người đó đang bật chia sẻ | như A | chỉ của mình | ✗ (403) |
| Bản tin tuần (Digest) | ✗ | ✅ | ✅ | **✗** | ✗ |
| Cài đặt AI của gia đình | ✗ | xem + **bật/tắt** | xem | **✗** (ẩn + 403) | ✗ |
| Cây dòng họ (beta) | ✗ | xem + sửa | xem (người sống bị che) | xem 3 tầng, không sửa | ✗ (403) |

---

## 1. Trang công khai & điều hướng chung (vai trò **K**)

| ID | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|
| PUB-01 | Mở `/` khi chưa đăng nhập | Trang giới thiệu (Landing); **không** bị đá sang `/login` | ☐ |
| PUB-02 | Mở `/how-it-works`, `/about`, `/pricing`, `/privacy`, `/terms`, `/support` | Tất cả mở được không cần đăng nhập, footer có link Facebook; `/privacy` không còn nhắc "bản ghi âm gửi AI để tạo văn bản" | ☐ |
| PUB-03 | Gõ địa chỉ không tồn tại, ví dụ `/abc123` | Trang 404 thân thiện | ☐ |
| PUB-04 | Chưa đăng nhập, mở thẳng `/home`, `/memories`, `/health`, `/family-group`, `/family-tree` | Bị chuyển về `/` (Landing) | ☐ |
| PUB-05 | Tắt mạng rồi tải lại trang | Banner "chưa có mạng" thân thiện, không trắng trang | ☐ |
| PUB-06 | Trên điện thoại/Chrome: *Cài đặt → Thêm vào màn hình chính* (PWA) | Cài được; mở lên giống app; iPhone: có hướng dẫn "Chia sẻ → Thêm vào MH chính" | ☐ |

---

## 2. Đăng nhập, hồ sơ, vai trò (mọi vai trò)

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| AUTH-01 | K | `/login` → tab **Email** → nhập email hợp lệ → nhận mã | Email có **mã 6 số + link đăng nhập**; chuyển sang `/email-otp` | ☐ |
| AUTH-02 | K | Nhập đúng mã ở `/email-otp` | Đăng nhập; mới → `/profile-setup`; cũ → vào thẳng gia đình | ☐ |
| AUTH-03 | K | Dùng **link** trong email (`/verify-email?token=`) | Đăng nhập thành công; mở lại **cùng link** → báo hết hạn/đã dùng | ☐ |
| AUTH-04 | K | Nhập sai mã nhiều lần (>5) | Khoá thử 1 giờ: "Quá nhiều lần thử sai…" | ☐ |
| AUTH-05 | K | Bấm gửi lại mã liên tiếp | Phải chờ N giây ("Vui lòng đợi … giây trước khi gửi lại") | ☐ |
| AUTH-06 | K | Nhập email sai định dạng | Lỗi "Email không hợp lệ" | ☐ |
| AUTH-07 | K | Nút **Đăng nhập Google** (nếu có hiện) | Đăng nhập, cùng email với tài khoản email ⇒ **dùng chung một tài khoản** | ☐ |
| AUTH-08 | K | Tab **Số điện thoại** (production) | Hiện lỗi "chưa khả dụng, hãy dùng email hoặc Google" (nếu SMS chưa bật). Dev: OTP `111111` | ☐ |
| AUTH-09 | A/B/C/D/E | **Profile-setup:** nhập họ tên, chọn vai trò | Con cháu/Bố mẹ → cỡ chữ `normal`; Ông bà → cỡ chữ `large` | ☐ |
| AUTH-10 | Đã có gia đình | Cố đổi vai trò tài khoản (API `PUT /auth/profile`) | Bị từ chối: "Không thể tự đổi vai trò sau khi đã tham gia gia đình" | ☐ |
| AUTH-11 | Mọi vai trò | Đăng xuất | Về đăng nhập, mở lại `/home` bị chặn | ☐ |
| AUTH-12 | Mọi vai trò | Đóng tab, mở lại sau vài giờ | Vẫn đăng nhập (phiên bền); token hết hạn tự làm mới, không văng ra | ☐ |
| AUTH-13 | AD1 | Khoá tài khoản B ở trang quản trị rồi B thao tác tiếp | B bị chặn, thấy thông báo "Tài khoản của bạn đã bị khóa…"; đăng nhập lại cũng bị từ chối | ☐ |
| AUTH-14 | Mọi vai trò | Cài đặt → **Xoá tài khoản** → xác nhận | Có bước xác nhận; sau xoá không đăng nhập lại được dữ liệu cũ; người dùng bị gỡ khỏi gia đình/cây | ☐ |
| AUTH-15 | A | Hồ sơ cá nhân: đổi tên, **ngày sinh**, **cỡ chữ**, **ảnh đại diện** | Lưu được; cỡ chữ lớn áp dụng ngay toàn giao diện; ảnh hiện ở Cài đặt/danh sách | ☐ |
| AUTH-16 | D/E | Cài đặt | Chỉ thấy: Hồ sơ cá nhân, Đăng xuất, Xoá tài khoản (không có gói/giao dịch/dòng họ/dark mode) | ☐ |
| AUTH-17 | D/E | Đặt trình duyệt chế độ tối trước đó | Giao diện Ông bà **luôn sáng** | ☐ |

---

## 3. Gia đình, mã mời, thêm ông bà, nhánh

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| FAM-01 | A (mới) | Chưa có gia đình → `/create-family` → nhập "Gia đình Nguyễn" | Tạo xong; vào `/home`; A là **admin** + **trưởng họ**; có **mã mời 6 ký tự** | ☐ |
| FAM-02 | A | Tạo gia đình với tên rỗng | Lỗi "Tên gia đình là bắt buộc" | ☐ |
| FAM-03 | B | `/join-family` nhập **mã mời** (gõ thường/hoa đều được) | Vào gia đình với vai trò `member`; ông bà (E) vào với vai trò `elder` | ☐ |
| FAM-04 | B | Nhập mã sai | "Mã mời không hợp lệ hoặc đã hết hạn" | ☐ |
| FAM-05 | B | Nhập lại mã của gia đình đã vào | "Bạn đã là thành viên của nhóm này rồi" | ☐ |
| FAM-06 | B | Thử >20 mã sai trong 10 phút | Bị giới hạn tốc độ | ☐ |
| FAM-07 | B (production, gia đình **Miễn phí**) | Vào gia đình đã có 1 người | Chặn: "Gia đình đã đạt tối đa 1 thành viên theo gói hiện tại…" | ☐ |
| FAM-08 | A | Trang **Dòng họ** → danh sách thành viên | Thấy tên, vai trò, ảnh; ông bà có "lần hoạt động cuối" chỉ khi họ **bật chia sẻ** | ☐ |
| FAM-09 | A | **Tạo lại mã mời** | Mã mới hiện; **mã cũ lập tức vô hiệu** (B' dùng mã cũ → "không hợp lệ") | ☐ |
| FAM-10 | B | Tìm nút tạo lại mã mời / đổi vai trò / xoá thành viên | **Không có** (và gọi API trực tiếp → 403) | ☐ |
| FAM-11 | A | Đổi vai trò B: member → admin → member | Cập nhật được | ☐ |
| FAM-12 | A (admin **duy nhất**) | Tự hạ mình xuống member / xoá chính mình | Chặn: "Đây là quản trị viên duy nhất — hãy chỉ định người khác…" | ☐ |
| FAM-13 | A | Xoá thành viên B | B mất truy cập gia đình; người ông bà do A tạo hộ bị **đăng xuất khỏi mọi máy** | ☐ |
| FAM-14 | B | **Rời gia đình** | Thành công; mất dữ liệu gia đình trên máy | ☐ |
| FAM-15 | A (admin duy nhất, còn thành viên khác) | Rời gia đình | Chặn: "hãy chỉ định người khác làm quản trị" | ☐ |
| FAM-16 | A (người cuối cùng) | Rời gia đình | Gia đình bị **lưu trữ**; mã mời không còn dùng được | ☐ |
| FAM-17 | A | **Thêm ông bà** (`/family-group/add-elder`): nhập "Bà Lan" (+SĐT liên hệ tuỳ chọn) | Tạo tài khoản ông bà; hiện **QR + link**; link dùng 1 lần, hết hạn 24 giờ | ☐ |
| FAM-18 | D (máy khác) | Quét QR/mở link `/pair` | Đăng nhập thẳng vào giao diện Ông bà (không cần email/SĐT); phiên dài (~365 ngày) | ☐ |
| FAM-19 | D | Mở lại **cùng link** lần 2 | "Mã không hợp lệ hoặc đã hết hạn. Nhờ con cháu tạo mã mới nhé." | ☐ |
| FAM-20 | A | Cấp **lại link** (mất máy/hết hạn); thử cả "đăng xuất khỏi mọi máy" | Link cũ chưa dùng bị thu hồi; tuỳ chọn đăng xuất làm D phải ghép lại | ☐ |
| FAM-21 | A | Không có ông bà nào: kiểm tra gợi ý "Thêm ông bà" / checklist "Bắt đầu" | Có CTA nổi bật; checklist hoàn thành dần khi làm xong từng bước | ☐ |
| FAM-22 | A | **Tạo nhánh mới** (`/family-group/create-branch`) | Nhánh mới trong **cùng dòng họ**, có mã mời riêng | ☐ |
| FAM-23 | B | Mở `/family-group/create-branch`, `/family-group/stats` | Không dùng được (chỉ trưởng họ); API → 403 | ☐ |
| FAM-24 | A | `/family-group/stats` | Thống kê dòng họ hiển thị | ☐ |
| FAM-25 | A | Mở hồ sơ một thành viên (`/family-group/members/:id`) | Thông tin cơ bản; nếu người đó tắt chia sẻ sức khỏe → có thông báo "đã tắt chia sẻ", **không lộ** số liệu | ☐ |
| FAM-26 | A | Thẻ "nhắc nhẹ" (engagement insight) | Chỉ admin thấy; B không thấy | ☐ |
| FAM-28 | A (gia đình **Miễn phí**, production) | Mở `/family-group/add-elder` | Thấy khung **"Gói Miễn phí: đang có 1/1 thành viên"**, thông báo hết chỗ + nút **Xem các gói**; nút tạo bị khoá. Gọi thẳng API `POST /families/:fid/elders` → 400 `MEMBER_LIMIT` | ☐ |
| FAM-29 | A (gói **Basic**, tối đa 3) | Thêm ông bà khi gia đình mới có 1 người; bấm **đúp** nút tạo | Chỉ tạo **1** tài khoản; khung hiện "1/3" rồi "2/3"; thêm tới 3/3 thì bị chặn (không vượt hạn mức dù gửi song song) | ☐ |
| FAM-30 | Vận hành | Gia đình **Miễn phí** tồn tại qua một lần **deploy/khởi động lại API** | Gia đình **vẫn là Miễn phí** (500MB, 1 thành viên) — không tự thành Basic (lỗi cũ: migration 015+029 nâng ngầm mỗi lần khởi động) | ☐ |
| FAM-27 | F | Gõ id gia đình của A vào API/URL (ví dụ `/api…/families/<id>/members`) | **403** "Bạn không thuộc gia đình này" | ☐ |

---

## 4. Trang chủ theo vai trò

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| HOME-01 | A/B/C | Mở `/home` | Lời chào, thao tác nhanh, "Sắp tới", kỷ niệm mới, sức khỏe ông bà, thành viên, tóm tắt dòng họ; **gói cước** hiện cho Con cháu | ☐ |
| HOME-02 | D/E | Mở `/home` thủ công | Tự chuyển `/elder-home` | ☐ |
| HOME-03 | D/E | `/elder-home` | Chữ to, nút lớn: Uống thuốc · Uống nước · Đi bộ · Sắp tới · Lịch sự kiện · Lời chúc · Sức khỏe · Ảnh kỷ niệm · Kể chuyện; **không** có menu nhiều tầng | ☐ |
| HOME-04 | D | Thuốc: bấm **Đã uống** | Trạng thái chuyển "đã uống"; **A nhận thông báo** (nếu D đã đồng ý chia sẻ) | ☐ |
| HOME-05 | D | Báo trạng thái: **Khỏe / Hơi mệt / Gọi cho tôi** | Lưu được; chọn "Gọi cho tôi" ⇒ A thấy cảnh báo (ElderCare + thông báo) | ☐ |
| HOME-06 | D | Nước: **+1 ly** | Tăng số ml hôm nay; thanh tiến độ cập nhật | ☐ |
| HOME-07 | A | Vào trang A bằng `/elder-home` | Xem được trang của ông bà (chế độ xem) | ☐ |
| HOME-08 | D | Thẻ "Lời nhắc hôm nay" | Có chữ nhắc (vd ngày giỗ); nút ▶ **chỉ hiện** khi đã bật TTS (hiện đang tắt) | ☐ |
| HOME-09 | A/B | Chuẩn bị: ông bà có thuốc chưa uống (có liều đã quá giờ), 1 ông bà bấm "Gọi cho tôi", sự kiện 2 ngày tới có việc cần làm. Mở `/home` | Thẻ **"Nhiệm vụ hôm nay"** (panel phải từ 1280 px, thẻ trong cột chính dưới 1280 px) liệt kê: thuốc **của mọi ông bà** (liều trễ tô đỏ, ghi "Đã trễ giờ"), "Gọi cho …", việc cần làm kèm "Ngày mai / Còn N ngày"; dòng "Còn N việc" | ☐ |
| HOME-10 | A | Bấm ô vuông của một thuốc / "Gọi cho …" | Ô thành dấu ✓, hiện nhãn **"Đã nhắc · <tên A>"** ngay; tải lại trang vẫn còn; ông bà vẫn chưa "đã uống" (không bị tích hộ) | ☐ |
| HOME-11 | B | Cùng gia đình với A, mở `/home` sau HOME-10 | B thấy **"Đã nhắc · <tên A>"** (khỏi nhắc trùng); B bấm lại ô ⇒ bỏ dấu, A thấy trở về "chưa nhắc" sau lần làm mới (≤ 60 giây hoặc khi quay lại tab) | ☐ |
| HOME-12 | A | Bấm ô của **việc cần làm** (sự kiện) | Gạch ngang; mở trang chi tiết sự kiện ⇒ việc đó đã **hoàn thành thật**; lần làm mới sau việc biến khỏi danh sách | ☐ |
| HOME-13 | D | Ông bà bấm **Đã uống** cho liều trong HOME-09 | Làm mới Trang chủ của A ⇒ nhiệm vụ thuốc đó **tự biến mất** (kể cả khi A đã bấm "đã nhắc") | ☐ |
| HOME-14 | A | Ông bà C **tắt chia sẻ sức khỏe**; tạo việc trong sự kiện **riêng tư** của B | Nhiệm vụ của C **không** hiện; việc của sự kiện riêng tư của B **không** hiện với A (B vẫn thấy) | ☐ |
| HOME-15 | A | Gia đình không có ông bà nào, không sự kiện | Thẻ hiện "Hôm nay không còn việc cần làm" + giải thích việc sẽ hiện ở đây | ☐ |
| HOME-16 | D/E | Gọi API `GET /v1/families/:fid/tasks/today` bằng tài khoản ông bà | 403 "Chỉ người chăm sóc mới xem được nhiệm vụ hôm nay" | ☐ |

---

## 5. Kỷ niệm & "Kể chuyện"

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| MEM-01 | A | `/memories/create`: tiêu đề + mô tả + ngày + địa điểm + 2–3 ảnh | Ảnh được nén rồi upload; kỷ niệm xuất hiện đầu dòng thời gian; **dung lượng gia đình tăng** | ☐ |
| MEM-02 | A | Tạo không có tiêu đề | Lỗi "title là bắt buộc" | ☐ |
| MEM-03 | A | Tiêu đề >200 ký tự / mô tả quá dài | Lỗi giới hạn độ dài | ☐ |
| MEM-04 | B | Xem `/memories`: lọc theo tháng/ngày, **"Ngày này năm xưa"**, tìm kiếm | Lọc đúng; tìm theo tiêu đề (và theo chữ của bản ghi âm) ra kết quả | ☐ |
| MEM-05 | B | Mở chi tiết, bấm ảnh | Trình xem ảnh toàn màn, lướt được | ☐ |
| MEM-06 | A | Sửa kỷ niệm do **B** tạo (A là admin) | Được phép | ☐ |
| MEM-07 | B (không phải người tạo) | Sửa kỷ niệm của người khác | Chặn: "Chỉ người tạo hoặc quản trị gia đình mới sửa được" | ☐ |
| MEM-08 | A (admin) | Mở kỷ niệm do **B** tạo → cuối trang bấm **Xoá kỷ niệm** | Hộp xác nhận: *"Xoá “…”? Sẽ mất N ảnh, M lời kể và K bình luận. Không thể hoàn tác. Kỷ niệm này do B tạo, họ sẽ được báo."* → Xoá: về `/memories`, kỷ niệm biến mất, **dung lượng giảm**; **B nhận thông báo** "…đã xoá kỷ niệm …" (bấm vào đưa về `/memories`) | ☐ |
| MEM-09 | B (người tạo) | Xoá kỷ niệm **của mình** | Xoá được, **không** có thông báo; B' (thành viên thường, không phải người tạo) **không thấy** nút "Xoá kỷ niệm"; gọi API trực tiếp → 403 "Chỉ người tạo hoặc quản trị gia đình mới xoá được kỷ niệm" | ☐ |
| MEM-09b | D/E (ông bà) | Mở kỷ niệm (kể cả do chính ông bà tạo) | **Không có** nút "Xoá kỷ niệm" và "Xóa ảnh" (tránh bấm nhầm; con cháu xoá hộ). Kỷ niệm của nhánh khác (phạm vi dòng họ): admin nhánh mình cũng **không** thấy nút xoá | ☐ |
| MEM-10 | B | **Thêm** ảnh vào kỷ niệm của người khác; sau đó thử **xoá** ảnh | Thêm ✅ (mọi thành viên). Xoá: chỉ **người tải ảnh**, **người tạo kỷ niệm** hoặc **quản trị** thấy nút "Xóa ảnh" (ở trình xem ảnh); thành viên khác không thấy, API → 403 "Chỉ người tải ảnh, người tạo kỷ niệm hoặc quản trị gia đình mới xoá được ảnh". Hết dung lượng khi thêm → 413 | ☐ |
| MEM-11 | B | **Bình luận** + thả cảm xúc; xoá bình luận | Bình luận ✅. Nút **Xoá** ở bình luận của **mình** (luôn hiện trên điện thoại; trên máy tính hiện khi rê chuột/focus) và ở **mọi** bình luận nếu là quản trị. Người khác không thấy nút; API → 403; xoá bình luận không tồn tại → 404 | ☐ |
| MEM-12 | D/E | Mở kỷ niệm: **thả cảm xúc**, đọc bình luận | Thả cảm xúc ✅. Có bình luận → thấy danh sách **chỉ đọc**, **không có ô viết**, không có lời mời "hãy là người đầu tiên"; chưa có bình luận nào → **ẩn cả mục Bình luận**. Quy tắc theo **vai trò tài khoản HOẶC vai trò gia đình** nên cũng đúng với ông bà tự tạo gia đình (vai trò gia đình `admin`) và với Con cháu bị đổi vai trò gia đình thành `elder`; gọi API bình luận → 403 "Tính năng này dành cho Con cháu" | ☐ |
| MEM-13 | D | `/story` (hoặc nút **Kể chuyện**): cho phép micro → ghi âm → dừng → lưu | Tự tạo kỷ niệm; hiển thị trình phát; ghi ≤ 10 phút; ghi >10 phút bị chặn/dừng | ☐ |
| MEM-14 | D | Ghi âm khi **từ chối** quyền micro | Thông báo thân thiện, không crash | ☐ |
| MEM-15 | A | Trong kỷ niệm của D: **nghe lại**, **Sửa văn bản** (gõ chữ thủ công), lưu | Lưu được; nhãn nguồn "Do máy nhận dạng" chỉ hiện nếu chữ do trình duyệt tạo | ☐ |
| MEM-16 | A/B/D | Kiểm tra **không còn** nút "Tạo văn bản bằng AI" / "Tạo lại bằng AI" | Không có (đã gỡ AI chép lời); ghi âm của ông bà **không** gửi cho AI | ☐ |
| MEM-17 | D | Sửa chữ của bản ghi **của mình**; thử sửa bản của người khác | Của mình ✅; của người khác ✗ ("Bạn không có quyền sửa văn bản này") | ☐ |
| MEM-18 | B | Xoá bản ghi âm của người khác | Chặn; admin A xoá được; người ghi xoá được của mình | ☐ |
| MEM-19 | A | Ghi âm khi **hết dung lượng** | "Đã hết dung lượng lưu trữ. Vui lòng nâng cấp gói…" | ☐ |
| MEM-20 | A | `/memories/year-review` | Tổng kết năm hiển thị số liệu | ☐ |
| MEM-21 | F | Mở kỷ niệm của gia đình A qua API | 403/404 | ☐ |
| MEM-22 | A | **Gắn người trên cây** vào kỷ niệm (chỉ khi cờ cây dòng họ bật cho dòng họ) | Chọn tối đa 20 người cùng dòng họ; hồ sơ người đó thấy lại kỷ niệm | ☐ |

---

## 6. Lịch Âm & sự kiện

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| CAL-01 | B | `/calendar`: chuyển **Tuần / Tháng / Năm**; chuyển **Âm / Dương** | Hiển thị đúng; ô có ngày Âm + Dương; có chấm sự kiện; ngày lễ VN (Tết, Giỗ Tổ, Trung Thu…) **tự có** mỗi năm | ☐ |
| CAL-02 | A | `/calendar/add`: tạo **giỗ** theo **Âm lịch** (vd 15/7), lặp **hằng năm Âm** | Nhập Âm ⇒ tự điền Dương và ngược lại; sự kiện hiện đúng ngày các năm sau | ☐ |
| CAL-03 | A | Tạo sinh nhật Dương lịch, nhắc trước 3 ngày + nhắc buổi sáng | Lưu được; xuất hiện ở "Sắp tới" | ☐ |
| CAL-04 | A | Lặp: hằng tuần, hằng tháng, "Chủ nhật đầu tiên mỗi tháng" | Các lần xuất hiện đúng trong khoảng ngày | ☐ |
| CAL-05 | A | Tháng nhuận: tạo sự kiện Âm ở tháng nhuận | Chấp nhận/validate đúng; nhập ngày Âm không hợp lệ ⇒ báo lỗi | ☐ |
| CAL-06 | B | Sửa / xoá sự kiện **công khai** do A tạo | Được phép (mọi thành viên) | ☐ |
| CAL-07 | A | Đánh dấu sự kiện **riêng tư** | B **không thấy** trong lịch/tìm kiếm; B gọi API chi tiết → 404 | ☐ |
| CAL-08 | A (gói Free/Basic, thanh toán bật) | Tạo sự kiện thứ 4 (Free) / thứ 11 (Basic) trong tháng | Chặn: "Gói … chỉ tạo tối đa N sự kiện/tháng. Nâng cấp gói…" | ☐ |
| CAL-09 | A | Tạo **phân loại** (màu/icon) mới; sửa; xoá | Dùng chung cả gia đình | ☐ |
| CAL-10 | A | Trong sự kiện giỗ: **việc cần làm** — "áp dụng mẫu gợi ý" (Mua hoa, Mua trái cây…), tick hoàn thành | Hiện danh sách mẫu; tick lưu lại | ☐ |
| CAL-11 | A | **Danh sách người mời**: thêm; đổi trạng thái (chưa mời/đã mời/sẽ đến/không đến) | Cả gia đình thấy | ☐ |
| CAL-12 | B | `/calendar/search` gõ "giỗ" | Ra mọi sự kiện giỗ | ☐ |
| CAL-13 | B | `/calendar/upcoming` | Danh sách sự kiện sắp tới; không có sự kiện trong N ngày ⇒ hiện **sự kiện gần nhất kế tiếp** | ☐ |
| CAL-14 | B | Xuất `.ics` một sự kiện / cả lịch | Tải file; mở được bằng Google/Apple Calendar | ☐ |
| CAL-15 | D | Mở lịch | Giao diện nút lớn hơn; xem được; thêm sự kiện được | ☐ |
| CAL-16 | F | Gọi API lịch của gia đình A | 403 | ☐ |

---

## 7. Lời chúc

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| GRT-01 | B | `/greetings/send`: chọn **một người**, dịp + nội dung | Gửi được; người nhận thấy ở "Đã nhận" | ☐ |
| GRT-02 | B | Chọn **nhiều người** / **Cả gia đình** | Mỗi người nhận một lời chúc | ☐ |
| GRT-03 | B | Dùng **mẫu có sẵn** (Sinh nhật, Tết, Trung Thu, Vu Lan, 8/3, 20/10, hồi phục) với phong cách ấm áp/hài hước/trang trọng | Mẫu điền vào ô nội dung, sửa được | ☐ |
| GRT-04 | B | Gửi thiếu nội dung / người nhận ngoài gia đình (API) | Lỗi "receiver_id và content là bắt buộc" / "Người nhận không thuộc gia đình này" | ☐ |
| GRT-05 | D | `/greetings`: xem "Đã nhận"; bấm **thả tim** | Trạng thái "Đã thả tim"; B thấy "đã thả tim" ở "Đã gửi" | ☐ |
| GRT-06 | D | Mở lời chúc chưa đọc | Số chưa đọc giảm; "Đánh dấu tất cả đã đọc" hoạt động | ☐ |
| GRT-07 | B | "Gửi tim" nhanh từ trang chủ | Gửi được | ☐ |
| GRT-08 | A/B | Nút **"Nhờ AI soạn"** trong khi gửi | **Không hiện** (AI soạn lời chúc đang tắt). Bật ⇒ xem mục 12 | ☐ |

---

## 8. Sức khỏe & thuốc

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| HLT-01 | D | `/health`: bảng sức khỏe cá nhân | Hiện bước chân/nước/thuốc hôm nay | ☐ |
| HLT-02 | D | `/health/steps`: nhập bước chân + mục tiêu | Lưu; thanh tiến độ cập nhật | ☐ |
| HLT-03 | D | `/health/water`: thêm ly nước; đổi mục tiêu ml | Lưu; không vượt giới hạn hợp lý | ☐ |
| HLT-04 | A | `/health/bmi`: chiều cao/cân nặng/mức vận động | Tính BMI + TDEE; **tuổi tự tính từ ngày sinh** trong hồ sơ; lưu lịch sử | ☐ |
| HLT-05 | A | `/health/medications` → thêm thuốc cho **ông bà D**: tên, liều, giờ nhắc, ngày bắt đầu/kết thúc | Tạo lịch; D thấy trong "Uống thuốc"; gói Free: chỉ 1 thuốc (nút Thêm bị khoá khi đạt hạn) | ☐ |
| HLT-06 | D | Bấm **Đã uống** / **Bỏ qua** cho từng giờ | Nhật ký cập nhật; thống kê tuân thủ (adherence) đổi | ☐ |
| HLT-07 | D | Không bấm, để quá giờ | Ghi nhận **bỏ lỡ**; con cháu nhận thông báo "bỏ lỡ liều" (cần D bật chia sẻ) | ☐ |
| HLT-08 | A | Sửa/xoá thuốc của ông bà | Được; B (thường) cũng quản lý được nếu cùng gia đình và D bật chia sẻ | ☐ |
| HLT-09 | D | **Tắt chia sẻ sức khỏe** (thẻ "Chia sẻ với con cháu"/công tắc) | Từ lúc này A/B xem số liệu D ⇒ **403** "họ có thể đã tắt chia sẻ"; vẫn thấy tên nhưng không thấy sức khỏe | ☐ |
| HLT-10 | D | Bật lại + chọn phạm vi **Gia đình** / **Cả dòng họ** | Phạm vi "dòng họ" ⇒ người nhánh khác xem được ở `/family-group/elders-today` | ☐ |
| HLT-11 | A | `/elder-care` ("Ông bà hôm nay thế nào") | Danh sách ông bà: thuốc đã uống, trạng thái báo, lần mở cuối; nút **gọi** | ☐ |
| HLT-12 | A | Ông bà **lâu chưa mở ứng dụng** (ngưỡng mặc định 36 giờ, `0` = tắt; **không báo 22:00–07:00 giờ VN**) | A nhận thông báo nhắc gọi hỏi thăm (chỉ khi D đang bật chia sẻ) | ☐ |
| HLT-13 | A | `/family-group/elders-today` | Gom ông bà cả dòng họ; ông bà nhánh khác **chỉ hiện** nếu họ chọn phạm vi "dòng họ" | ☐ |
| HLT-14 | A | **Quét đơn thuốc bằng ảnh** | Nút **ẩn** nếu `AI_OCR_ENABLED` chưa bật (hiện tại: ẩn sau khi deploy bản sửa). Bật ⇒ quét ảnh → xem lại từng thuốc → **Lưu**; ảnh bị xoá sau khi quét | ☐ |
| HLT-15 | F | Gọi API sức khỏe của D | 403 | ☐ |

---

## 9. Thông báo, đẩy (push), bản tin tuần

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| NOT-01 | A | Sau các hành động của D (uống thuốc, bỏ lỡ, gọi tôi) mở `/notifications` | Có thông báo tương ứng, chưa đọc đậm; chuông có số | ☐ |
| NOT-02 | A | Mở 1 thông báo; "Đọc tất cả"; xoá 1 thông báo | Số chưa đọc cập nhật; xoá được | ☐ |
| NOT-03 | A | Cài đặt → bật **Thông báo đẩy** | Trình duyệt xin quyền; bật được (iPhone cần "Thêm vào MH chính" trước); tắt lại được | ☐ |
| NOT-04 | D/E | Cài đặt | **Không** có công tắc đẩy/bản tin (ông bà không nhận) | ☐ |
| NOT-05 | A | Cài đặt → công tắc **Bản tin tuần** | Bật/tắt được; mặc định bật | ☐ |
| NOT-06 | A | `/digest` | Danh sách bản tin tuần (tối đa 12 tuần); chỉ ông bà **đã đồng ý chia sẻ** mới có số liệu | ☐ |
| NOT-07 | D | Mở `/digest` | Chuyển về trang ông bà / bị chặn ("Chỉ con cháu xem được bản tin tuần") | ☐ |
| NOT-08 | A | Chờ **Chủ nhật 19:00 (giờ VN)** | Bản tin tuần được tạo bằng **văn bản mẫu** (AI diễn đạt đang tắt); thông báo "Bản tin tuần của gia đình 📋" | ☐ |

---

## 10. Trợ lý hỏi–đáp (Ông bà)

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| AST-01 | D | `/assistant`: hỏi "Hôm nay có sự kiện gì?" (gõ hoặc giọng nói) | Trả lời chữ to từ dữ liệu lịch; có nút đọc thành tiếng | ☐ |
| AST-02 | D | Hỏi giờ uống thuốc / thuốc còn lại / uống nước / ngày Âm | Trả lời đúng theo dữ liệu của chính D | ☐ |
| AST-03 | D | Nói "tôi đau ngực/khó thở" | Hướng dẫn **gọi 115** + báo con cháu (cảnh báo màu đỏ) | ☐ |
| AST-04 | D | Hỏi "uống thêm thuốc được không / liều bao nhiêu" | **Từ chối**, khuyên hỏi bác sĩ | ☐ |
| AST-05 | D | "Nhắn con cháu" | Gửi tin cho con cháu khi D đồng ý chia sẻ | ☐ |
| AST-06 | D | Hỏi câu sức khỏe chung (FAQ) | FAQ sức khỏe **tắt** (chưa có bác sĩ duyệt) — trả lời "không có" thân thiện | ☐ |

---

## 11. Dòng họ & cây dòng họ

### 11.1 Dòng họ

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| GRP-01 | A | `/family-group`: xem nhánh, thành viên, gói | Thông tin đầy đủ; Con cháu thấy gói, ông bà không | ☐ |
| GRP-02 | G | Vào nhánh khác của cùng dòng họ | Thấy dòng họ; **không** thấy dữ liệu riêng nhánh A (kỷ niệm/lịch `family`) | ☐ |
| GRP-03 | A | Tạo sự kiện/kỷ niệm phạm vi **cả dòng họ** (giỗ tổ, họp mặt) | G thấy; nội dung phạm vi nhánh thì G **không** thấy | ☐ |

### 11.2 Cây dòng họ (beta — chỉ dòng họ **Taido** hiện được bật)

Chi tiết từng thao tác: [family-tree-user-guide.md](../project/family-tree-user-guide.md). Ma trận quyền: [family-tree-permissions.md](../project/family-tree-permissions.md).

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| TREE-01 | A (Taido) | Menu **Cây dòng họ** | Hiện cây (forest); cuộn/kéo/phóng to mượt | ☐ |
| TREE-02 | Người dòng họ **khác** | Mở `/family-tree` | Thông báo "đang thử nghiệm, chưa mở cho dòng họ của bạn" (API 404) | ☐ |
| TREE-03 | A | **Dựng cây** → "Đưa thành viên vào cây"; chạy **lần 2** | Lần 2 không tạo trùng | ☐ |
| TREE-04 | A | **Thêm người thân** (cha/mẹ/con/vợ chồng/anh chị em) từ một người | Tạo + nối cùng lúc; quan hệ vô lý (vòng lặp, 3 cha mẹ ruột) bị **chặn**; đáng ngờ (chênh tuổi) hỏi xác nhận | ☐ |
| TREE-05 | A | Nhiều đời vợ/chồng: thêm vợ/chồng thứ 2, kết thúc hôn nhân đầu | Cả hai hiện; hôn nhân cũ có ngày kết thúc | ☐ |
| TREE-06 | A | Đổi quan hệ cha mẹ: ruột → nuôi → kế; gỡ quan hệ | Cập nhật đúng; ghi nhật ký | ☐ |
| TREE-07 | A | **Nhập hàng loạt** (dán bảng, **xem trước**, rồi lưu); dán lại lần 2 | Xem trước báo lỗi từng dòng; gộp với người đã có; lần 2 **không nhân đôi** | ☐ |
| TREE-08 | A | Nhập/xuất **GEDCOM** | Xuất ra `.ged` (chỉ trưởng họ); nhập lại không mất người | ☐ |
| TREE-09 | B | Người **còn sống** của nhánh khác | Chỉ thấy tên, ảnh, giới tính, **năm sinh**; ẩn ngày tháng sinh/âm lịch/tiểu sử/nơi an táng | ☐ |
| TREE-10 | B | **Xưng hô** giữa 2 người (hồ sơ → "gọi nhau là gì") | Ví dụ: cháu gọi ông ngoại / cậu / anh trai… đúng; thiếu dữ kiện ⇒ nói rõ **thiếu gì** thay vì đoán | ☐ |
| TREE-11 | B | **"Đây là tôi"** trên nút của mình | Gửi yêu cầu; admin nhận thông báo, **duyệt/từ chối**; duyệt xong B sửa được **tiểu sử + ảnh** của mình | ☐ |
| TREE-12 | G | Sửa người thuộc nhánh **A** | Bị chặn (chỉ quản trị đúng nhánh/trưởng họ) | ☐ |
| TREE-13 | A | **Xoá khỏi cây → Khôi phục** | Xoá mềm; khôi phục lại đủ quan hệ | ☐ |
| TREE-14 | A | **Xuất/In** sổ gia phả + sơ đồ | In/PDF; người sống đã bị che theo quyền người xem | ☐ |
| TREE-15 | D | Mở cây | Giao diện ông bà: 3 tầng quanh mình, chữ to, **không có nút sửa** | ☐ |
| TREE-16 | A | Nhập 2000 người (dữ liệu thử) | Mở cây <1 giây; hiện "đã rút gọn, chọn *Chỉ xem quanh người này*" khi >500 nút | ☐ |
| TREE-17 | A | Giỗ/sinh nhật tự vào Lịch sau khi nhập ngày mất/ngày sinh | Chỉ khi quản trị bấm đồng bộ (không tự tạo hàng loạt); không đụng sự kiện tự tạo | ☐ |

---

## 12. Tính năng AI (hiện **hầu hết tắt**)

Trạng thái production: có khoá OpenRouter + `AI_ENABLED=1`, **mọi cờ tính năng đang tắt**. Chép lời "Kể chuyện" đã **gỡ bỏ**. Quét đơn thuốc cần `AI_OCR_ENABLED=1` (sau khi deploy bản sửa).

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| AI-01 | A | Cài đặt → thẻ **Tính năng AI** | Admin có công tắc bật/tắt cho cả gia đình; B chỉ xem | ☐ |
| AI-02 | D/E | Cài đặt, mở trực tiếp API ai-settings | Không có mục AI; API **403** | ☐ |
| AI-03 | A | Mở kỷ niệm có ảnh, tìm nút **"Gợi ý từ ảnh"** | Không hiện khi cờ tắt. Bật cờ + gia đình bật AI: gợi ý tiêu đề/mô tả tiếng Việt, **không đoán tên/tuổi**; bấm lại trong 24h lấy từ cache | ☐ |
| AI-04 | A | Bật cờ nhưng **tắt** AI ở thẻ gia đình | Gợi ý bị chặn 403 (kể cả bản đã cache) | ☐ |
| AI-05 | A | Gửi lời chúc → **Nhờ AI soạn** (khi bật) | 3 bản nháp; **không tự gửi**; chọn kiểu ấm áp/trang trọng/hài/thơ; không chứa link/email | ☐ |
| AI-06 | A | Vượt hạn mức ngày hoặc trần 10 USD/tháng | 429 thân thiện "đã dùng hết lượt AI…" | ☐ |
| AI-07 | Quản trị | Bảng `ai_usage` sau mỗi lượt | Có dòng (feature, model, chi phí thật); không lưu nội dung | ☐ |

---

## 13. Gói cước, thanh toán, cài đặt, tìm kiếm, quản trị hệ thống

### 13.1 Gói & thanh toán (**không trả tiền thật** khi test — dừng ở bước hiện QR/mã)

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| SUB-01 | A | Cài đặt → **Gói đăng ký** | 4 gói: Miễn phí (0,5 GB/1 người), Basic (2 GB/3), Premium (10 GB/6), Family+ (50 GB/12); hiển thị dung lượng đã dùng | ☐ |
| SUB-02 | B | Mở gói | Xem được; nâng cấp bởi Con cháu (quyền theo từng gia đình) | ☐ |
| SUB-03 | D/E | Mở `/subscription`, `/subscription/payment`, `/subscription/history` | Bị chuyển `/elder-home`; API checkout → 403 | ☐ |
| SUB-04 | A | Chọn gói → màn thanh toán → dừng ở bước trả tiền | Hiện thông tin thanh toán; **không** trả thật; quay lại không tạo giao dịch lẻ | ☐ |
| SUB-05 | A | Lịch sử giao dịch | Danh sách giao dịch (nếu có); chi tiết từng giao dịch | ☐ |
| SUB-06 | A | Hạ gói khi dung lượng đã vượt | **Không xoá ảnh cũ**; chỉ chặn tải thêm | ☐ |

### 13.2 Cài đặt, tìm kiếm, giao diện

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| SET-01 | A/B/C | Bật **giao diện tối** | Đổi ngay; nhớ lại sau tải lại | ☐ |
| SET-02 | A | Cỡ chữ: normal / large / x-large | Áp dụng toàn trang | ☐ |
| SET-03 | A | **Tìm kiếm toàn cục** (phím tắt/biểu tượng kính lúp): tìm tên thành viên, kỷ niệm, sự kiện | Kết quả đúng, bấm vào mở đúng trang; **ông bà không có** ô tìm kiếm này | ☐ |
| SET-04 | A | Trang Hỗ trợ / Điều khoản / Chính sách trong Cài đặt | Mở được; email hỗ trợ hiển thị đúng | ☐ |

### 13.3 Trang quản trị hệ thống `adminexe`

| ID | Vai trò | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|---|
| ADM-01 | AD1 | Đăng nhập đúng; thử sai mật khẩu nhiều lần | Đăng nhập được; sai nhiều ⇒ khoá tạm (rate limit) | ☐ |
| ADM-02 | AD1 | Tổng quan + biểu đồ theo thời gian + danh sách người dùng + gia đình | Số liệu hiển thị; lượt truy cập web được thống kê | ☐ |
| ADM-03 | AD1 | **Khoá/mở khoá** người dùng B | B bị chặn đăng nhập/gọi API; mở khoá lại hoạt động | ☐ |
| ADM-04 | AD2 (chỉ xem) | Xem như AD1; thử khoá người dùng | Nút khoá ẩn; API ghi → **bị từ chối** (read-only) | ☐ |
| ADM-05 | AD1/AD2 | Tìm dữ liệu cây/phả hệ của người dùng | **Không có** (admin hệ thống không có đường đọc cây) | ☐ |
| ADM-06 | K | Mở `adminexe` khi chưa đăng nhập | Chỉ hiện form đăng nhập; mọi API admin → 401 | ☐ |

---

## 14. Bảo mật & phi chức năng (làm một lượt với F và B)

| ID | Các bước | Kết quả mong đợi | ☐ |
|---|---|---|---|
| SEC-01 | F gọi API bất kỳ của gia đình A (kỷ niệm, lịch, thành viên, sức khỏe, thuốc, cây) bằng id của A | **403/404**, không rò dữ liệu | ☐ |
| SEC-02 | Gọi API không có token / token hết hạn | **401**; web tự làm mới token hoặc đưa về đăng nhập | ☐ |
| SEC-03 | B gọi API của admin (đổi vai trò, xoá thành viên, tạo lại mã mời, tạo nhánh, thống kê dòng họ) | **403** | ☐ |
| SEC-04 | D gọi API thanh toán / digest / ai-settings | **403** | ☐ |
| SEC-05 | Gửi hàng loạt yêu cầu (OTP, nhập mã mời, tạo ghi âm…) | Bị giới hạn tốc độ (429) | ☐ |
| SEC-06 | Tải lên file quá lớn (>15 MB) / sai định dạng | Từ chối rõ ràng (413/400) | ☐ |
| SEC-07 | Đăng nhập bằng 2 trình duyệt cùng tài khoản; đăng xuất ở 1 nơi | Phiên còn lại vẫn dùng được đến khi hết hạn (kiểm tra hành vi mong muốn) | ☐ |
| SEC-08 | Tắt/bật cờ cây dòng họ (`FAMILY_TREE_ENABLED=0`) | Mọi route cây trả 404; dữ liệu giữ nguyên | ☐ |
| SEC-09 | Kiểm tra màn hình trên điện thoại (≥320 px) với A và D | Không tràn ngang; nút ông bà ≥ 56 px; chữ đọc được | ☐ |

---

## 15. Mẫu ghi lỗi

```
ID ca kiểm thử:        (vd MEM-08)
Vai trò / tài khoản:   (vd A — admin, gia đình "Gia đình Nguyễn")
Môi trường / giờ:      (production | local) — 2026-10-xx hh:mm
Các bước đã làm:       1) … 2) …
Kết quả mong đợi:
Kết quả thực tế:
Ảnh chụp / log:        (đính kèm; KHÔNG dán mật khẩu, mã OTP, token)
Mức độ:                Chặn / Nghiêm trọng / Trung bình / Nhẹ
```

## 16. Gợi ý thứ tự test (tiết kiệm thời gian)

1. **Local**, tài khoản A + B + C + D + F: mục 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 14.
2. **Production** (không thanh toán): mục 1, 2 (email/Google), mục 11.2 với dòng họ **Taido**, mục 13.3, rồi `SEC-08`.
3. Khi bật thêm AI/deploy bản mới: lặp mục 12 và HLT-14.

> Cập nhật tài liệu này mỗi khi thêm/đổi chức năng. Nguồn sự thật về quyền: code ở `server/src/routes/*` và `web/src/App.tsx`.
