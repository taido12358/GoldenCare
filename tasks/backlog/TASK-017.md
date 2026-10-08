# TASK-017

## Title

Migration DB: cột `health_share_scope` trên `users`

## Goal

Thêm cột cho phép ông/bà chọn phạm vi chia sẻ sức khỏe — `family` (mặc định, chỉ nhánh mình, hành vi hiện tại không đổi) hoặc `group` (cả dòng họ). Không đổi ý nghĩa `users.share_health` hiện có (vẫn là công tắc tổng).

Quyết định kiến trúc đầy đủ: [ADR-0012](../../docs/decisions/ADR-0012-suc-khoe-cross-nhanh.md). Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md).

## Scope

- Migration mới `server/migrations/028_health_share_scope.sql`:
  - `ALTER TABLE users ADD COLUMN health_share_scope ENUM('family','group') NOT NULL DEFAULT 'family'`.
  - Idempotent theo đúng pattern các migration trước (guard qua `information_schema.columns`).
- **Không đồng bộ `db/001_schema.sql`** — file này đã lệch từ trước (chỉ gộp tới migration 012 + 026, thiếu hẳn 013-025 gồm cả `users.share_health`/`is_managed` mà migration 022/003 đã thêm — xem header file đó). Thêm riêng `health_share_scope` vào sẽ tham chiếu 1 khái niệm (`share_health`) không tồn tại trong chính snapshot đó, gây hiểu nhầm thêm thay vì bớt. Ghi nhận nợ kỹ thuật có sẵn, không tự vá piecemeal ở task này — dùng `npm run migrate` (nguồn thật) cho dev, đúng khuyến nghị đã có sẵn trong header `db/001_schema.sql`.
- **Không** đổi bất kỳ route backend nào ở bước này — chỉ migration.

## Dependencies

Không phụ thuộc task nào trước đó (chỉ cần ADR-0011 đã merge — đã xong). **Chặn** TASK-018 (backend cần cột này tồn tại).

## Affected Modules

`server/migrations/`. Không đụng `src/`, `web/`, `db/001_schema.sql` (xem lý do ở mục Scope).

## Acceptance Criteria

- Migration chạy sạch trên DB dev trống (`npm run migrate`).
- Migration chạy sạch trên DB đã có dữ liệu (không mất dữ liệu, cột mới mặc định `'family'` cho mọi user hiện có — giữ nguyên hành vi cũ).
- Chạy lại lần 2 không lỗi (idempotent).

## Testing

- Chạy `npm run migrate` trên DB dev trống (Docker MySQL cục bộ, theo quy trình đã dùng ở TASK-013), kiểm tra `DESCRIBE users` có cột mới đúng kiểu.
- Chạy lại migration lần 2, xác nhận không lỗi.

## Documentation

Không cần cập nhật `docs/project/requirements.md` ở task này (chỉ migration, chưa đổi hành vi API) — cập nhật cùng lúc với TASK-018.

## Status

**VERIFIED trên production thật** (2026-09-22 — Docker cục bộ không lên được ổn định lúc code, nên deploy thẳng lên VPS qua `autodeploy` thay vì test local trước, theo đề nghị của người dùng). Deploy `a4f7ccc` chạy `THÀNH CÔNG` — log VPS xác nhận migration `028_health_share_scope.sql` chạy sạch (`✅ Migration hoàn tất`), backup DB tự động trước khi chạy (đúng cơ chế `autodeploy.sh`). Kiểm tra trực tiếp DB production qua SSH: `DESCRIBE users` có cột `health_share_scope ENUM('family','group') NOT NULL DEFAULT 'family'` đúng thiết kế; `SELECT health_share_scope, COUNT(*) FROM users GROUP BY health_share_scope` → cả 5 user thật hiện có đều tự động `'family'` — không mất dữ liệu, đúng mặc định giữ hành vi cũ.
