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
- Đồng bộ `db/001_schema.sql` (dùng cho Docker dev nhanh) cho khớp schema mới.
- **Không** đổi bất kỳ route backend nào ở bước này — chỉ migration.

## Dependencies

Không phụ thuộc task nào trước đó (chỉ cần ADR-0011 đã merge — đã xong). **Chặn** TASK-018 (backend cần cột này tồn tại).

## Affected Modules

`server/migrations/`, `db/001_schema.sql`. Không đụng `src/`, `web/` code.

## Acceptance Criteria

- Migration chạy sạch trên DB dev trống (`npm run migrate`).
- Migration chạy sạch trên DB đã có dữ liệu (không mất dữ liệu, cột mới mặc định `'family'` cho mọi user hiện có — giữ nguyên hành vi cũ).
- Chạy lại lần 2 không lỗi (idempotent).
- `db/001_schema.sql` khớp với migration mới.

## Testing

- Chạy `npm run migrate` trên DB dev trống (Docker MySQL cục bộ, theo quy trình đã dùng ở TASK-013), kiểm tra `DESCRIBE users` có cột mới đúng kiểu.
- Chạy lại migration lần 2, xác nhận không lỗi.

## Documentation

Không cần cập nhật `docs/project/requirements.md` ở task này (chỉ migration, chưa đổi hành vi API) — cập nhật cùng lúc với TASK-018.

## Status

**PLANNED** — chưa bắt đầu.
