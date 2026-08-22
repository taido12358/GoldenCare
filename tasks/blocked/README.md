# Blocked Tasks

Không có task nào đang ở trạng thái `BLOCKED` tại thời điểm khởi tạo (2026-08-22). Xem [`../state/blockers.md`](../state/blockers.md) cho danh sách việc chờ người dùng (không hẳn là task bị chặn, mà là bước cần hạ tầng/tài khoản thật).

Khi một task ở `tasks/active/` bị chặn (thiếu quyết định, thiếu tài khoản, phụ thuộc việc khác chưa xong), di chuyển file task sang đây với `Status: BLOCKED` và ghi rõ lý do chặn + việc cần để gỡ chặn.
