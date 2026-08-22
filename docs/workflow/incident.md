# Incident Workflow

Trạng thái: PLANNED — chưa có quy trình incident chính thức (dự án quy mô cá nhân/gia đình, chưa có on-call).

Khi xảy ra sự cố production thật (mini PC/API down, mất dữ liệu...):

1. Ghi lại vào `logs/incidents/` (tạo file mới theo ngày, mô tả triệu chứng → nguyên nhân → cách khắc phục).
2. Nếu nguyên nhân là quyết định kiến trúc sai, cân nhắc ghi ADR mới ở `docs/decisions/` mô tả hướng sửa.
3. Cập nhật [`../../tasks/state/blockers.md`](../../tasks/state/blockers.md) nếu sự cố đang chặn công việc khác.

Không để trống mãi — điền quy trình thật khi lần đầu xử lý 1 incident thật.
