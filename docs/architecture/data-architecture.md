# Data Architecture

- **Database:** MySQL 8.0, utf8mb4 (hỗ trợ tiếng Việt và emoji). Dev: Docker local (`db/docker-compose.yml`) hoặc cài thủ công; production: theo hạ tầng đã chọn (xem [infrastructure.md](infrastructure.md)).
- **Migration:** idempotent, tăng dần trong `server/migrations/` (hiện tới `052_greeting_cards.sql` — 52 migrations). Hướng dẫn chi tiết: [`MIGRATIONS.md`](../../docs/database/MIGRATIONS.md). Quy tắc thêm migration: [`../../rules/database/README.md`](../../rules/database/README.md).
- **Object Storage:** ảnh kỷ niệm/avatar — dev lưu local (`server/uploads`, serve qua `/static`), production dùng Cloudflare R2 khi bật (`STORAGE_PROVIDER=r2`). Nén ảnh 2 cỡ (thumbnail 200px + full 1080px) trước khi upload — quy tắc đầy đủ: [`../project/requirements.md`](../project/requirements.md) mục "Lưu trữ ảnh".
- **Âm lịch:** lưu song song `solar_date` + `lunar_month`/`lunar_day`/`is_leap_month` — không suy ra một chiều. Lý do & quyết định: [ADR-0002](../decisions/ADR-0002-lunar-calendar-dual-storage.md).

Schema đầy đủ: [`../../db/001_schema.sql`](../../db/001_schema.sql). Không chép lại schema ở đây — sửa trực tiếp qua migration, không sửa file schema gốc.
