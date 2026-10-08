# Kế hoạch: Quản lý dòng họ bằng cây dòng họ (phả hệ)

> Trạng thái: **kế hoạch — chưa code** (2026-10-06). Quyết định kiến trúc đề xuất: [ADR-0016](../decisions/ADR-0016-cay-gia-pha.md) (Proposed). Tiếp nối sáng kiến "mô hình gia đình 2 cấp" ([family-hierarchy-plan.md](family-hierarchy-plan.md), nơi "bảng quan hệ" từng được liệt vào mục *không làm ở bản này*).
> Mục tiêu: cho mỗi dòng họ có **một cây phả hệ sống** — thấy ai là cha/mẹ/con/vợ/chồng của ai qua nhiều đời, tính xưng hô, và nối với giỗ/sinh nhật/kỷ niệm/tài khoản đã có.

## 0. Phạm vi sản phẩm

**Có trong v1 (MVP):** nút "người" (cả người đã mất / chưa có tài khoản), quan hệ cha mẹ–con (ruột/nuôi/kế) và vợ chồng (nhiều đời vợ/chồng), xem cây (kéo/thu phóng/thu gọn/tập trung theo người/tìm kiếm), hồ sơ từng người, thêm nhanh người thân theo ngữ cảnh, nhận/liên kết tài khoản, phân quyền + riêng tư, cờ tính năng.
**Giai đoạn 2:** dựng cây nhanh từ thành viên có sẵn, ngày giỗ/sinh nhật tự vào lịch (âm lịch), gắn kỷ niệm với người, tính xưng hô tiếng Việt.
**Giai đoạn 3:** xuất PDF/ảnh "gia phả", nhập/xuất GEDCOM, app di động (chỉ xem), hiệu năng quy mô lớn.
**Không làm ở v1:** chia sẻ công khai, DNA, sửa đồng thời thời gian thực, gộp hai cây của hai dòng họ, đề xuất sửa của thành viên thường (để sau), AI đọc gia phả chép tay (TASK-052, tuỳ chọn).

## 1. Tổng kết tiến độ

| # | Việc | Giai đoạn | Ước lượng | Task |
|---|---|---|---|---|
| 1 | Chốt quyết định + wireframe | 0 | 1 ngày | [TASK-036](../../tasks/backlog/TASK-036.md) |
| 2 | Spike thư viện bố cục cây (web + khả thi di động) | 0 | 1,5 ngày | [TASK-037](../../tasks/backlog/TASK-037.md) |
| 3 | Migration: `persons`, `person_parents`, `person_unions`, `person_claims` | 1 | 1 ngày | [TASK-038](../../tasks/backlog/TASK-038.md) |
| 4 | API người: CRUD, quyền, riêng tư, xoá mềm, nhật ký | 1 | 2 ngày | [TASK-039](../../tasks/backlog/TASK-039.md) |
| 5 | API quan hệ + API cây (kiểm ràng buộc, tải theo nhánh) | 1 | 3 ngày | [TASK-040](../../tasks/backlog/TASK-040.md) |
| 6 | Module xưng hô tiếng Việt (thuần + test ma trận) | 2 | 3 ngày | [TASK-041](../../tasks/backlog/TASK-041.md) |
| 7 | Liên kết người ↔ tài khoản (nhận nút, duyệt, mời) | 1 | 2 ngày | [TASK-042](../../tasks/backlog/TASK-042.md) |
| 8 | Web: trang cây (xem) | 1 | 5 ngày | [TASK-043](../../tasks/backlog/TASK-043.md) |
| 9 | Web: hồ sơ người + thêm/sửa quan hệ | 1 | 4 ngày | [TASK-044](../../tasks/backlog/TASK-044.md) |
| 10 | Web: dựng cây ban đầu (từ thành viên có sẵn, trình hướng dẫn) | 2 | 3 ngày | [TASK-045](../../tasks/backlog/TASK-045.md) |
| 11 | Tích hợp: giỗ/sinh nhật vào lịch, kỷ niệm ↔ người | 2 | 4 ngày | [TASK-046](../../tasks/backlog/TASK-046.md) |
| 12 | Xuất PDF/ảnh gia phả + GEDCOM nhập/xuất | 3 | 4 ngày | [TASK-047](../../tasks/backlog/TASK-047.md) |
| 13 | Mobile (React Native): xem cây + hồ sơ | 3 | 5 ngày | [TASK-048](../../tasks/backlog/TASK-048.md) |
| 14 | Riêng tư & phân quyền: rà soát, kiểm thử IDOR, chính sách | 1→3 | 2 ngày | [TASK-049](../../tasks/backlog/TASK-049.md) |
| 15 | Hiệu năng quy mô 500–2000 người | 3 | 2 ngày | [TASK-050](../../tasks/backlog/TASK-050.md) |
| 16 | QA đầu-cuối, tài liệu, OpenAPI, triển khai beta | 3 | 2 ngày | [TASK-051](../../tasks/backlog/TASK-051.md) |
| 17 | (Tuỳ chọn) AI gợi ý nút cây từ ảnh trang gia phả | sau v1 | 4 ngày | [TASK-052](../../tasks/backlog/TASK-052.md) |

Tổng ≈ **45 ngày công** cho một người (≈ 9 tuần); chia 2–3 luồng song song ≈ 5–6 tuần. **MVP (đủ để dùng thử với 1 dòng họ) = TASK-036, 037, 038, 039, 040, 042, 043, 044 + phần đầu 049 ≈ 22 ngày.**

**Tiến độ code (cập nhật 2026-10-06):** ✅ TASK-036 (ADR Accepted + dữ liệu mẫu `server/tests/fixtures/familyTree.ts`), ✅ 038 (migration 044 — idempotent, đã chạy 2 lần trên MySQL tạm), ✅ 039 (API người), ✅ 040 (API quan hệ + cây + đường nối), ✅ 041 (xưng hô `kinship.ts` + `relation-to`, quy tắc: [kinship-rules.md](kinship-rules.md)), ✅ 042 (nhận nút/duyệt/liên kết trực tiếp/bootstrap/mời; `routes/familyTreeClaims.ts`). Tất cả sau cờ `FAMILY_TREE_ENABLED` (mặc định **tắt** trên production; `GET /auth/config` trả `family_tree`). Web: ✅ 043 (trang xem cây `FamilyTreePage`, bố cục tự dựng `web/src/utils/treeLayout.ts`, chế độ ông bà), ✅ 044 (hồ sơ `PersonProfilePage`, thêm nhanh/nối người đã có, đổi loại/gỡ quan hệ, kết thúc hôn nhân, liên kết tài khoản, nhật ký). Đã chạy đầu-cuối bằng Edge + API thật + MySQL tạm (bootstrap → nối cha–con → thêm vợ/chồng → hồ sơ → sửa → thành viên thường chỉ xem → chế độ ông bà). 046 (giỗ/sinh nhật tự vào Lịch — giỗ phạm vi dòng họ, sinh nhật phạm vi nhánh; kỷ niệm ↔ người; `POST /:gid/persons/sync-calendar` để đồng bộ lại sau khi bật) đã xong. 049 (quyền & riêng tư) đã có ma trận + test tự động + chính sách ([family-tree-permissions.md](family-tree-permissions.md)). 045 (trình dựng cây + nhập bảng dán 500 dòng) và 047 (GEDCOM + in) đã xong. **Tạm dừng 048 (di động) theo yêu cầu — tập trung web trước.** 050 (hiệu năng) đã đo + tối ưu (xem mục 7); 051 phần mã/tài liệu/công cụ xong (xem [family-tree-rollout.md](family-tree-rollout.md)), còn QA thủ công + beta thật. Mobile (048) tạm dừng, rồi chủ dự án quyết định merge autodeploy + bật beta bằng `FAMILY_TREE_GROUP_ALLOWLIST` (hoặc `FAMILY_TREE_ENABLED=1` cho tất cả). Ghi chú thiết kế khi code: ngày kết hôn/kết thúc của `person_unions` hiện chỉ nhận đủ `YYYY-MM-DD` (chưa có độ chính xác — bổ sung bằng migration 045 cùng TASK-046); quyền cạnh cha/mẹ–con theo nhánh của người CON, cạnh vợ/chồng theo nhánh của MỘT trong hai người; tìm kiếm gấp `đ→d` ở cả hai phía vì collation `utf8mb4_unicode_ci` không coi đ = d.

## 2. Thứ tự & phụ thuộc

```
036 ──► 037 ─────────────────────────────┐
  └───► 038 ──► 039 ──► 040 ──► 042 ──► 044
                  │       │              │
                  │       └──► 041       └──► 045 ──► 046 ──► 047
                  └──────────────► 043 ──┘
049 chạy xuyên suốt (mỗi API mới đều có test A-vs-B)      048 sau 043/044      050 sau 043      051 cuối      052 sau v1
```
Có thể song song, **không trùng file**: (a) backend 038–042; (b) spike + UI cây 037/043 khi 040 có dữ liệu mẫu; (c) module xưng hô 041 (thuần, độc lập).

## 3. Quyết định cần chốt trước khi bắt đầu code

Xem bảng D-TREE-1…8 trong [ADR-0016](../decisions/ADR-0016-cay-gia-pha.md) (kèm khuyến nghị). Cần chốt **D-TREE-1, 2, 3, 4** trước TASK-038; D-TREE-8 do kết quả TASK-037.

## 4. Quy tắc dữ liệu & an toàn (áp cho mọi task)

- Migration idempotent, đánh số tiếp từ `044_`; **thử trên MySQL tạm** (quy trình ở `docs/workflow/` và log server 2026-10-06) trước khi deploy; backup trước.
- Mọi route mới đặt sau `requireAuth` + `requireGroupAccess/Role`; truy vấn luôn lọc theo `family_group_id` (chống IDOR giữa các dòng họ); test **A-vs-B** cho từng route `:gid/:pid`.
- Không bao giờ trả cho người ngoài nhánh: ngày sinh đầy đủ, SĐT, địa chỉ của **người đang sống**; người đã mất hiển thị đầy đủ trong dòng họ.
- Không đưa dữ liệu cây vào prompt AI (nếu sau này tích hợp AI chỉ gửi số liệu tổng hợp, đúng nguyên tắc của ADR-0015).
- Cờ `FAMILY_TREE_ENABLED` (server) + `/auth/config` để web ẩn/hiện; mặc định **tắt** đến khi qua beta.
- Xoá = **xoá mềm** (`deleted_at`) + nhật ký (ai/ lúc nào/ trước-sau) để khôi phục được.

## 5. Rủi ro chính

| Rủi ro | Giảm thiểu |
|---|---|
| Nhập liệu nặng nề → cây bỏ dở | Trình hướng dẫn dựng từ thành viên có sẵn (045), thêm nhanh theo ngữ cảnh (044), GEDCOM nhập (047) |
| Dữ liệu sai/vòng lặp/trùng người | Kiểm ràng buộc ở service + cảnh báo trùng tên/ngày sinh + xoá mềm + nhật ký (039/040) |
| Bố cục cây vỡ khi có tái hôn/nhiều đời | Spike 037 với bộ dữ liệu thật + chế độ "tập trung" (tổ tiên/hậu duệ n đời) thay vì vẽ toàn bộ |
| Riêng tư người sống / người không dùng app | Hiển thị tối thiểu, quyền theo nhánh, cập nhật Chính sách, nhật ký (049) |
| Hiệu năng ở dòng họ lớn | Tải theo nhánh/độ sâu, CTE đệ quy có giới hạn, ảo hoá render (050) |
| Xưng hô Việt phức tạp, dễ sai | Module thuần + ma trận test nhờ người trong họ rà soát (041) |

## 6. Tiêu chí hoàn thành

- [ ] Dòng họ thử nghiệm dựng được cây ≥ 4 đời, ≥ 60 người, có tái hôn và người đã mất; không lỗi vòng lặp/trùng.
- [ ] Mọi route mới có test A-vs-B; người sống không lộ trường nhạy cảm cho người ngoài nhánh.
- [ ] `tsc`, toàn bộ `npm test`, `npm run build` (web) xanh; migration chạy 2 lần trên MySQL thật không lỗi.
- [ ] Giỗ/sinh nhật xuất hiện đúng ngày âm/dương trong Lịch; tính xưng hô đúng trên ma trận ≥ 40 trường hợp.
- [ ] Tắt cờ `FAMILY_TREE_ENABLED` → mọi thứ như cũ.

## 7. Số đo hiệu năng (TASK-050, 2026-10-07)

Đo trên **MySQL 8 thật** (container tạm trên VPS, qua SSH tunnel; RTT DB ≈ 8–9 ms) với dữ liệu giả sinh từ `tests/fixtures/familyTree.ts`; script: `server/tests/perf/treePerf.ts` (không chạy trong `npm test`). Máy dev Windows, Node 20.

| Người | Endpoint | Lạnh (ms) | Ấm — có bộ nhớ đệm (ms) | JSON |
|---|---|---|---|---|
| 2000 | `GET /tree` mặc định (con cháu, depth 4) | 300–420 | 85–105 | 395 KB (500 nút, `truncated`) |
| 2000 | `GET /tree` quanh một người (depth 3) | 175–220 | 30 | 6 KB |
| 2000 | `GET /persons/:id/relatives`, `/tree/path`, `/relation-to` | 160–230 | 23–35 | ≤ 3 KB |
| 2000 | tìm kiếm tên | 70–80 | 50 | 27 KB |
| 5000 | `GET /tree` mặc định | 400–520 | 94 | 395 KB (500 nút, `truncated`) |
| 5000 | `GET /tree` quanh một người | 410–960 (lần đầu có nhiễu) | 34–78 | 6 KB |
| 5000 | xưng hô / đường nối / hồ sơ | 300–610 | 24–31 | ≤ 3 KB |

- **Lạnh** = lần đầu sau khi hết hạn bộ nhớ đệm: tải đồ thị cả dòng họ (3 truy vấn song song: persons ≈ 55 ms, parents ≈ 48 ms, unions ≈ 38 ms ở 2000 người; ≈ 107/109/83 ms ở 5000 người, đã gồm RTT tunnel) + dựng 500 nút. Đã gồm khởi động JIT nên số đầu tiên của mỗi lần chạy cao hơn.
- **Ấm** = trong 5 giây sau đó: dùng lại đồ thị đã tải (`loadGraphCached`), chỉ còn chọn nút + 1 truy vấn lấy hồ sơ + che dữ liệu + JSON.
- **Đã sửa nhờ số đo:** truy vấn `person_unions` trước đây quét toàn bộ chỉ mục của MỌI dòng họ (`type=index`, ~tổng số cặp trong DB); thêm gợi ý `JOIN_ORDER(a, u)` để đi từ người của dòng họ → `uq_person_union` (EXPLAIN: `ref`). Bộ nhớ đệm đồ thị 5 giây/dòng họ (cache cả Promise nên 20 request đồng thời chỉ tải 1 lần; mọi request ghi qua guard xoá đệm khi xong).
- **Ngân sách đạt?** `GET /tree` depth ≤ 4 với 2000 người: ấm ≈ 85–105 ms (< 300); lạnh ≈ 300–420 ms qua tunnel (sát/ vượt ngân sách một chút; trên VPS cùng máy với DB sẽ thấp hơn vì không có RTT/đường truyền). 5000 người: không treo (Node giữ nguyên phản hồi), luôn `truncated=true` và giao diện dẫn sang chế độ "Chỉ xem quanh người này".
- **Trình duyệt** (Edge headless, vẽ phần mềm, kéo + thu phóng liên tục 2,5 giây): bố cục thuần **3 ms / 9 ms / 18 ms** cho 60 / 500 / 2000 nút (không cần Web Worker); **60 FPS** ở 60 và 500 nút, **≈ 50 FPS** (p95 33 ms) ở 2000 nút nhờ chỉ dựng thẻ trong khung nhìn (≈ 320 thẻ); bộ nhớ JS 10 / 22 / 45 MB (< 300 MB). Chưa đo trên điện thoại Android thật (di động tạm dừng).
- Chỉ mục: không cần migration mới — `EXPLAIN` cho thấy cả 3 truy vấn đã dùng chỉ mục (`idx_persons_group`, `PRIMARY`/`uq_person_union`).
