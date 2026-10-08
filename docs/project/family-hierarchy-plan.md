# Kế hoạch: Mô hình gia đình 2 cấp (Dòng họ → Gia đình nhỏ)

> Trạng thái: **TASK-013/014/015 VERIFIED, TASK-016 IMPLEMENTED (người dùng chấp nhận mức này)** — quyết định kiến trúc đã chốt ([ADR-0011](../decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md)). Migration + backend verify thật bằng Docker MySQL + server thật + `curl`. Web verify thật qua Chrome (đăng nhập giả cục bộ, backend+DB thật): luồng tạo nhánh mới chạy đúng đầu-cuối, rule ẩn thanh toán với Ông bà xác nhận bằng ảnh chụp — **phát hiện + vá 1 bug crash thật** (`FamilyGroupPage.tsx` crash trắng khi Ông bà vào thẳng URL, vì server đã đúng đắn bỏ `subscription_plan` khỏi response nhưng trang web giả định field đó luôn tồn tại). Mobile: build+cài+chạy thật trên emulator Android (3 cấu hình khác nhau) không crash + rà soát tay từng dòng code không thấy bug tương tự web, nhưng chưa thao tác tay tới màn Dòng họ (máy không đủ RAM chạy emulator+backend cùng lúc) — đã hỏi trực tiếp, người dùng chọn dừng ở mức này, tự verify sau. Deploy `master`→`autodeploy`: bị chặn bởi quyền hệ thống, người dùng chọn tự merge/deploy. Xem mục Status ở từng task để biết chi tiết bằng chứng. Viết bởi AI Agent ngày 2026-09-22, theo góp ý của giảng viên hướng dẫn đồ án.
> Mục tiêu: thay model gia đình phẳng hiện tại bằng model 2 cấp — 1 dòng họ (gia đình lớn) chứa nhiều gia đình nhỏ (nhánh) — và tách role theo đúng phạm vi (dòng họ vs gia đình nhỏ) thay vì 1 enum phẳng như hiện tại.

## 0. Vì sao đổi

Giảng viên chê: phân vai (role) và cách chia gia đình hiện tại không ổn. Gợi ý: thực tế sẽ có 1 gia đình lớn (dòng họ) có rất nhiều người dùng, và bên trong đó có nhiều gia đình nhỏ (từng nhánh/hộ). Ví dụ: dòng họ Nguyễn có ông bà tổ + nhiều người con, mỗi người con lập 1 gia đình riêng — gia đình nhỏ — nhưng tất cả vẫn thuộc dòng họ lớn để xem chung giỗ tổ, họp mặt.

Chi tiết đầy đủ về bối cảnh, phương án đã cân nhắc và lý do chọn: [ADR-0011](../decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md) (không lặp lại ở đây).

## 0.1 Tổng kết tiến độ

| # | Việc | Trạng thái | Task |
|---|---|---|---|
| 1 | ADR quyết định kiến trúc | ✅ Viết xong (Proposed) | [ADR-0011](../decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md) |
| 2 | Migration DB + backfill (`family_groups`, `group_members`, `families.family_group_id`/`status`, `family_members.status`/`left_at`) | ✅ VERIFIED — chạy thật trên MySQL Docker (DB trống + backfill dữ liệu có sẵn, idempotent) | [TASK-013](../../tasks/backlog/TASK-013.md) |
| 3 | Backend: role resolution, API dòng họ, visibility scope cho nội dung | ✅ VERIFIED — test tay `curl` với server+DB thật, vá 1 bug rò thanh toán phát hiện lúc test | [TASK-014](../../tasks/backlog/TASK-014.md) |
| 4 | Web UI: quản lý dòng họ, chọn phạm vi nội dung, màn thành viên role kép | ✅ VERIFIED — luồng tạo nhánh chạy thật qua Chrome, phát hiện + vá 1 bug crash thật (elder vào thẳng URL) | [TASK-015](../../tasks/backlog/TASK-015.md) |
| 5 | Mobile UI: tương đương TASK-015 cho app di động | 🟡 IMPLEMENTED — build/cài/chạy thật OK + rà soát code tay không thấy bug; người dùng chọn dừng ở mức này (RAM máy không đủ chạy tiếp) | [TASK-016](../../tasks/backlog/TASK-016.md) |

Thứ tự bắt buộc: **013 → 014 → (015 và 016 làm song song được)**.

## 1. Sơ đồ mô hình

```
FamilyGroup "Dòng họ Nguyễn" (family_groups — MỚI)
│  role cấp này: group_admin / group_elder / group_member (group_members — MỚI)
│
├── Family "Nhánh ông Minh" (families — bảng CŨ, giữ nguyên vai trò "gia đình nhỏ")
│     role cấp này: admin / member / elder (family_members — CỘT role giữ nguyên)
│     nội dung riêng: visibility_scope = 'family'
│
├── Family "Nhánh cô Lan"
│
└── Family "Nhánh chú Hùng"

Nội dung chung cả họ (giỗ tổ, họp mặt): visibility_scope = 'group', gắn family_group_id
```

Chọn giữ nguyên bảng `families` = "gia đình nhỏ" (không đổi tên, không đổi FK ở `memories`/`events`/`health_*`/`subscriptions`/`wishes`) — chỉ thêm tầng `family_groups` phía trên. Lý do đầy đủ: xem ADR-0011 mục "Quyết định" + "Alternatives Considered".

## 2. Case khó đã lường trước (từ brainstorm với ChatGPT + đối chiếu thực tế đồ án)

| Case | Cách xử lý |
|---|---|
| 1 người thuộc nhiều gia đình nhỏ (vd: vừa admin nhà mình, vừa member nhà vợ/chồng) | Many-to-many sẵn có qua `family_members`, không cần đổi gì — quyền luôn dựa trên membership, không suy diễn qua "cùng 1 user". |
| Ly hôn / rời khỏi 1 gia đình nhỏ | Không xoá row `family_members` — set `status='left'` + `left_at`, giữ lịch sử. |
| Tách nhánh (1 gia đình nhỏ tách thành 2) | Không xoá `families` cũ — tạo `families` mới cùng `family_group_id`, chuyển thành viên cần thiết sang; đánh dấu cũ `status='archived'` nếu không dùng nữa. |
| Dòng họ lớn (vài trăm người) | Bắt buộc `GET /family-groups/:id/families` và danh sách thành viên có `page`/`limit`/`search` — không load hết 1 lần (chi tiết ở TASK-014). |
| Ông/bà là "gốc" cả dòng họ vs chỉ "gốc" 1 nhánh | `elder` là 1 role theo phạm vi, không phải 1 cấp hierarchy riêng — set `group_elder` ở `group_members` (gốc cả họ) và/hoặc `elder` ở `family_members` (gốc 1 nhánh), độc lập nhau. |

## 3. Không làm ở bản này

- ~~Bảng `relationships` (quan hệ cha-con/vợ-chồng thật, cây phả hệ huyết thống đầy đủ)~~ — **nay được nhặt lại** thành sáng kiến riêng: [ADR-0016](../decisions/ADR-0016-cay-gia-pha.md) và [family-tree-plan.md](family-tree-plan.md) (TASK-036…052).
- Sửa `docs/project/requirements.md` mục "Nhóm gia đình" — chỉ cập nhật khi TASK-013/014 thực sự IMPLEMENTED, để tài liệu "nguồn chính thức" luôn khớp code thật.

## 4. Tiếp nối — xem sức khỏe cross-nhánh trong cùng dòng họ (ADR-0012, 2026-09-22)

Sau khi TASK-013/014/015 VERIFIED + deploy production, người dùng yêu cầu mở rộng thêm: dòng họ 10 người có nhiều nhánh chỉ ghép 1 ông/bà + 1 cháu (elder-first pairing, ADR-0010) — cháu cần xem được sức khỏe ông bà ở nhánh khác cùng dòng họ, không chỉ nhánh mình.

| # | Việc | Trạng thái | Task |
|---|---|---|---|
| 1 | ADR quyết định kiến trúc | ✅ Viết xong (Accepted) | [ADR-0012](../decisions/ADR-0012-suc-khoe-cross-nhanh.md) |
| 2 | Migration DB: cột `health_share_scope` | ✅ VERIFIED trên production thật | [TASK-017](../../tasks/backlog/TASK-017.md) |
| 3 | Backend: xem cross-nhánh (chỉ đọc) + API tổng hợp | ✅ VERIFIED trên production thật | [TASK-018](../../tasks/backlog/TASK-018.md) |
| 4 | Web UI: chọn phạm vi + màn tổng hợp | ✅ VERIFIED trên production thật | [TASK-019](../../tasks/backlog/TASK-019.md) |
| 5 | Mobile UI: tương đương + vá lỗ hổng thiếu consent UI | 🟡 IMPLEMENTED — chưa build/test thiết bị thật | [TASK-020](../../tasks/backlog/TASK-020.md) |

Thứ tự bắt buộc: **017 → 018 → (019 và 020 làm song song được)**.

Quyết định đã chốt (chi tiết đầy đủ ở ADR-0012): cháu nhánh khác chỉ **xem**, không quản lý (thêm/sửa thuốc); màn tổng hợp gồm **tất cả** ông bà trong dòng họ (cả nhánh mình lẫn nhánh khác); thông báo/nhắc thuốc **không** mở rộng theo dòng họ (vẫn chỉ nhánh, tránh làm phiền); tính năng "cháu tham gia nhiều nhánh" (family switcher) **tách riêng, ghi backlog TASK-021, không làm đợt này**.

## 5. Tiếp nối — gắn nhãn nhánh + thống kê dòng họ (ADR-0013, 2026-09-23)

Sau khi TASK-013..020 deploy production, người dùng yêu cầu: các trang Kỷ niệm/Lịch/Lời chúc/Trang chủ chưa "biết" gì về mô hình nhiều-nhánh mới — nội dung dùng chung cả họ không có nhãn cho biết nhánh nào tạo ra, và trang Dòng họ chưa có số liệu so sánh giữa các nhánh.

| # | Việc | Trạng thái | Task |
|---|---|---|---|
| 1 | Backend: số liệu mỗi nhánh (`GET /:gid/families`), endpoint `GET /:gid/stats` mới, gắn `family_name` cho kỷ niệm/sự kiện/lời chúc | ✅ VERIFIED trên production thật | [TASK-022](../../tasks/backlog/TASK-022.md) |
| 2 | Web: badge nhánh (Kỷ niệm/Lịch/Lời chúc) + mở rộng trang Dòng họ + trang Thống kê dòng họ mới + widget Trang chủ | ✅ VERIFIED trên production thật | [TASK-023](../../tasks/backlog/TASK-023.md) |
| 3 | Mobile: tương đương TASK-023 | 🟡 IMPLEMENTED — chưa build/test thiết bị thật | [TASK-024](../../tasks/backlog/TASK-024.md) |

Thứ tự bắt buộc: **022 → (023 và 024 làm song song được)**.

Quyết định đã chốt (chi tiết đầy đủ ở ADR-0013): chỉ gắn **nhãn** (badge tên nhánh) cho nội dung thực sự cross-nhánh, không tổ chức lại danh sách thành section theo nhánh; Lời chúc chỉ gắn nhãn, **không** mở rộng quyền gửi cross-nhánh (giữ tinh thần ADR-0012); trang Thống kê dòng họ chỉ Trưởng họ (`group_admin`) xem được.

## 6. Tiếp nối — gộp trang Dòng họ + Thành viên, đưa lên điều hướng chính (ADR-0014, 2026-09-23)

Người dùng yêu cầu tách hẳn 1 trang riêng để xem dòng họ + thành viên, dễ truy cập hơn (trước đây 2 trang riêng lồng trong Cài đặt).

| # | Việc | Trạng thái | Task |
|---|---|---|---|
| 1 | Web: gộp trang, đưa lên sidebar chính | ✅ VERIFIED trên production thật | [TASK-025](../../tasks/backlog/TASK-025.md) |
| 2 | Mobile: gộp màn, gộp menu Cài đặt | 🟡 IMPLEMENTED — chưa build/test thiết bị thật | [TASK-026](../../tasks/backlog/TASK-026.md) |

Quyết định đã chốt (chi tiết đầy đủ ở ADR-0014): giữ tên "Dòng họ"; danh sách nhánh chỉ hiện khi dòng họ có >1 nhánh; section Thành viên chỉ hiện đúng nhánh của mình, **không** mở rộng xem thành viên cross-nhánh (thuộc TASK-021, chưa làm); mobile không thêm tab điều hướng mới, chỉ gộp menu Cài đặt.

## 7. Tham khảo

- Quyết định kiến trúc đầy đủ: [ADR-0011](../decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md), [ADR-0012](../decisions/ADR-0012-suc-khoe-cross-nhanh.md), [ADR-0013](../decisions/ADR-0013-hien-thi-nhanh-thong-ke.md), [ADR-0014](../decisions/ADR-0014-gop-trang-dong-ho-thanh-vien.md).
- Model hiện tại (trước khi đổi): `docs/project/requirements.md` mục "Nhóm gia đình", schema hiện có `db/001_schema.sql` + `server/migrations/001_init.sql`.
- Mẫu cách theo dõi tiến độ 1 sáng kiến lớn nhiều task: [`ui-ux-upgrade-plan.md`](ui-ux-upgrade-plan.md) mục 0.1.
