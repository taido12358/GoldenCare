# Cây dòng họ — triển khai beta, theo dõi và đường lui

Áp dụng cho TASK-051. Quyết định kiến trúc: [ADR-0016](../decisions/ADR-0016-cay-gia-pha.md). Quyền & riêng tư: [family-tree-permissions.md](family-tree-permissions.md). Số đo hiệu năng: [family-tree-plan.md](family-tree-plan.md) mục 7.

> **Trạng thái:** mã nằm ở `master`; **chưa** merge sang `autodeploy` (chủ dự án sẽ quyết định). Mọi bước dưới đây chỉ thực hiện sau khi chủ dự án đồng ý.

## 1. Ba mức bật tính năng (đọc lúc chạy — đổi biến rồi restart container API là đủ)

| Cấu hình trong `server/.env` (VPS) | Hiệu lực |
|---|---|
| không đặt `FAMILY_TREE_ENABLED`, không đặt `FAMILY_TREE_GROUP_ALLOWLIST` | **Tắt** với mọi dòng họ (mặc định production) |
| không đặt `FAMILY_TREE_ENABLED`, `FAMILY_TREE_GROUP_ALLOWLIST=<gid1>,<gid2>` | **Beta**: chỉ các dòng họ trong danh sách; dòng họ khác nhận 404 |
| `FAMILY_TREE_ENABLED=1` | Bật cho **mọi** dòng họ |
| `FAMILY_TREE_ENABLED=0` | **Công tắc khẩn**: tắt tất cả, kể cả dòng họ trong danh sách. Dữ liệu cây được giữ nguyên |

`GET /auth/config` trả `family_tree` (có dòng họ nào dùng được không → hiện mục "Cây dòng họ" ở menu) và `family_tree_beta` (true khi đang ở chế độ danh sách). Người ở dòng họ chưa được mở mà vào thẳng trang cây sẽ thấy thông báo "đang thử nghiệm, chưa mở cho dòng họ của bạn".

Lấy id dòng họ: trang Dòng họ trên web (URL `/family-groups/<gid>`), hoặc `SELECT id, name FROM family_groups` trong container mysql.

## 2. Quy trình đưa lên production

1. **Trước deploy** (tại máy dev): `server`: `npx tsc --noEmit && npm test` xanh; `web`: `npm run build` xanh; migration 044/045 đã chạy 2 lần liên tiếp trên MySQL 8 tạm (xem log TASK-051). Sao lưu: `bash server/scripts/backup.sh` trên VPS — kiểm tra file `db-*.sql.gz` mới, không rỗng (`gzip -t`).
2. **Deploy với cờ tắt**: merge `master` → `autodeploy` (khi chủ dự án đồng ý). Migration 044/045 chạy khi API khởi động (idempotent). Không đặt `FAMILY_TREE_*` ⇒ mặc định tắt. Smoke test (mục 4) phần "cờ tắt".
3. **Bật beta cho 1–2 dòng họ tình nguyện**: thêm `FAMILY_TREE_GROUP_ALLOWLIST=<gid>` vào `.env` trên VPS rồi `docker compose -f docker-compose.cloudflared.yml --env-file .env up -d api` (restart API). Báo trước cho dòng họ tình nguyện rằng đây là bản thử nghiệm; khuyên họ tự xuất GEDCOM định kỳ.
4. **Theo dõi 7 ngày** (mục 3). Không lỗi nghiêm trọng, không rò dữ liệu giữa dòng họ ⇒ mở rộng: thêm dòng họ vào danh sách, hoặc đặt `FAMILY_TREE_ENABLED=1`.
5. Ghi kết quả vào `server/STATUS.md` + log vận hành; đánh dấu TASK-051 `VERIFIED` chỉ khi đã chạy thật.

## 3. Theo dõi sau khi bật (log API)

`docker compose … logs --since 24h api` rồi tìm:

- `[SLOW QUERY]` có `persons`/`person_parents`/`person_unions` > 500 ms — nếu lặp lại, xem `docs/project/family-tree-plan.md` mục 7 (gợi ý `JOIN_ORDER`, cache đồ thị 5 s).
- Mã 500 trên `/v1/family-groups/*/persons|tree|claims|import|export` (lỗi máy chủ), 429 bất thường (giới hạn ghi: 300/10 phút/người/dòng họ).
- Đếm nhanh hàng ngày (trong container mysql): số người, số cạnh, số yêu cầu chờ duyệt, nhật ký `person_audit_log` theo `action` — để thấy dòng họ beta có dùng thật không.
- **Rò rỉ giữa dòng họ**: mọi truy vấn người luôn kèm `family_group_id`; test tự động quét mọi route. Nếu người dùng báo thấy người lạ trên cây → tắt ngay (mục 5) và điều tra.

## 4. Smoke test sau deploy

Script: `bash server/scripts/smoke-family-tree.sh` (cần `API` = `https://…/v1`, `TOKEN` = access token của một **tài khoản thử nghiệm** quản trị dòng họ beta, `GID` = id dòng họ beta; không bao giờ dán token vào git/nhật ký).

- **Cờ tắt** (trước khi bật beta): chạy với `EXPECT=off` — `/auth/config` có `family_tree:false`, mọi route cây trả 404.
- **Beta/bật**: chạy với `EXPECT=on` — tạo một người thử → xem trong danh sách và cây → xoá mềm. Người thử bị xoá mềm (có thể khôi phục/dọn sau); script **không** đụng dữ liệu thật của dòng họ.

## 5. Đường lui

| Mức | Cách | Dữ liệu |
|---|---|---|
| Gỡ nhanh (giây–phút) | `FAMILY_TREE_ENABLED=0` + restart API (hoặc bỏ dòng họ khỏi danh sách) | **Giữ nguyên**; bật lại là dùng tiếp |
| Quay mã về bản trước | revert merge trên `autodeploy` (xem `ADR-0009`, `docs/workflow/release.md`). Migration 044/045 chỉ **thêm** bảng/cột nên mã cũ vẫn chạy được | Giữ nguyên |
| Xoá dữ liệu cây của MỘT dòng họ (chủ họ yêu cầu) | `server/src/scripts/purgeFamilyTree.ts` (xem dưới) | **Xoá vĩnh viễn** (khôi phục từ sao lưu) |
| Khôi phục sự cố dữ liệu | nạp lại bản sao lưu — [restore.md](../workflow/restore.md) | theo bản sao lưu |

### Xoá dữ liệu cây của một dòng họ

```bash
# 1) sao lưu (bắt buộc), trên VPS
bash server/scripts/backup.sh
# 2) xem sẽ xoá gì (mặc định KHÔNG xoá)
docker compose -f docker-compose.cloudflared.yml --env-file .env exec api \
  node -r ts-node/register/transpile-only src/scripts/purgeFamilyTree.ts <gid>
# 3) xoá thật: cần --execute, nhập lại đúng id ở --confirm, và file sao lưu mới (<24 giờ, không rỗng)
... purgeFamilyTree.ts <gid> --execute --confirm <gid> --backup /var/backups/goldencare/db-<stamp>.sql.gz
```

Script chỉ xoá: người, quan hệ cha mẹ–con, vợ/chồng, yêu cầu nhận nút, liên kết kỷ niệm↔người, **sự kiện Lịch tự sinh** (giỗ/sinh nhật), và nhật ký sửa cây của dòng họ đó — trong một giao dịch (lỗi → không xoá gì). Không đụng gia đình, thành viên, kỷ niệm, sự kiện do người dùng tự tạo (chỉ gỡ liên kết `person_id`). Đã kiểm trên MySQL 8 thật: dòng họ khác nguyên vẹn.

## 6. Việc người (không tự động hoá được)

- Rà soát nội dung xưng hô bởi người lớn tuổi/hiểu phong tục ([kinship-rules.md](kinship-rules.md)).
- QA thủ công 3 vai trò trên dữ liệu thật của dòng họ beta (quản trị dòng họ, quản trị nhánh, thành viên thường/ông bà).
- Quyết định thời hạn giữ người xoá mềm (đề xuất 90 ngày + job dọn) và cập nhật chính sách riêng tư.
