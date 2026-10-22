# Database Documentation

Nguồn thật, không chép lại ở đây:

- Setup nhanh (Docker, dev): [`../../db/README.md`](../../db/README.md)
- Schema gốc: [`../../db/001_schema.sql`](../../db/001_schema.sql)
- Seed mẫu: [`../../db/002_seed.sql`](../../db/002_seed.sql)
- Migration tăng dần (nguồn sự thật hiện tại của schema): [`../../server/migrations/`](../../server/migrations/) — hiện tới `052_greeting_cards.sql` (52 migrations)
- Quy tắc & business rule liên quan dữ liệu: [`../../rules/database/README.md`](../../rules/database/README.md), [`../architecture/data-architecture.md`](../architecture/data-architecture.md)

## Cây dòng họ / phả hệ (migration 044–045)

```mermaid
erDiagram
  family_groups ||--o{ persons : "family_group_id (cây của dòng họ)"
  families ||--o{ persons : "family_id (nhánh — nhãn, có thể NULL)"
  users ||--o| persons : "user_id (UNIQUE theo dòng họ — nút đã nhận)"
  persons ||--o{ person_parents : "child_id"
  persons ||--o{ person_parents : "parent_id"
  persons ||--o{ person_unions : "person_a_id (a < b)"
  persons ||--o{ person_unions : "person_b_id"
  persons ||--o{ person_claims : "xin nhận nút (pending/approved/rejected)"
  family_groups ||--o{ person_audit_log : "ai sửa gì"
  persons ||--o{ memory_persons : "gắn kỷ niệm"
  memories ||--o{ memory_persons : ""
  persons ||--o{ calendar_events : "person_id + auto_generated (giỗ/sinh nhật)"
```

- `persons`: tên (họ/tên/hiển thị/biệt danh JSON), `gender`, ngày sinh/mất khuyết (`*_precision`: unknown|year|month|day) + âm lịch (`*_lunar_day/month/is_leap`), `is_deceased`, `burial_place`, `bio`, `visibility` (group|private_details), `deleted_at` (xoá mềm).
- `person_parents(child_id, parent_id, kind)` khoá chính (child, parent); `person_unions` cặp duy nhất (`person_a_id < person_b_id`), `started_at/ended_at/end_reason`.
- Chỉ mục quan trọng cho hiệu năng: `idx_persons_group` (family_group_id…) cho mọi truy vấn tải đồ thị; `uq_person_union`. Số đo: [family-tree-plan.md](../project/family-tree-plan.md) mục 7.
- Migration idempotent (chạy lại mỗi lần API khởi động): `CREATE TABLE IF NOT EXISTS` + kiểm `information_schema` trước `ALTER`; đã chạy 2 lần liên tiếp trên MySQL 8 tạm.
- Đường lui dữ liệu: [family-tree-rollout.md](../project/family-tree-rollout.md) mục 5 (`purgeFamilyTree.ts`).
