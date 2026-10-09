# After Coding

Sau mỗi task đáng kể, cập nhật:

- `tasks/active/` — di chuyển task sang `tasks/completed/` hoặc `tasks/blocked/` nếu xong/kẹt.
- [`../../tasks/state/current-state.md`](../../tasks/state/current-state.md) — nếu trạng thái tổng thể đổi.
- [`../../logs/progress/current.md`](../../logs/progress/current.md) — cập nhật phase/in-progress/next.
- [`../../logs/ai-agent/latest.md`](../../logs/ai-agent/latest.md) + tạo session log mới tại `logs/ai-agent/sessions/YYYY/MM/`.

Nếu thay đổi làm đổi trạng thái tính năng, bug list, hạ tầng, deploy hoặc số liệu đo → cập nhật hai báo cáo `outcome2` (`D:\taido\outcome2\` và bản chép `taido/outcome2/`) — xem [`outcome-reports.md`](outcome-reports.md).
Nếu có quyết định kiến trúc mới (chọn thư viện, đổi hạ tầng, đổi pattern...) → thêm ADR tại `docs/decisions/`.
Nếu có thay đổi rule → sửa file trong `rules/` tương ứng, không ghi rule mới vào `CLAUDE.md`.
Nếu có thay đổi kiến trúc → cập nhật `docs/architecture/`.

Không cần làm tất cả các bước trên cho task cực nhỏ (sửa typo, đổi 1 dòng CSS) — dùng phán đoán, nhưng **luôn** cập nhật nếu task làm thay đổi trạng thái "Đã có/Chưa có" của một tính năng.
