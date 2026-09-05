# ADR-0005: Hợp nhất nhận diện màu "Ấm Gia Đình" cho cả 2 frontend

Date: 2026-09-05 (phát hiện khi review toàn dự án — code đã đổi từ trước, ADR hoá lại quyết định thực tế)
Status: Accepted — Supersedes [ADR-0001](ADR-0001-two-frontend-brand-separation.md)

## Context

ADR-0001 (2026-07-02) quy định app di động giữ tông xanh dương (`primary #2563EB`), tách biệt hoàn toàn với tông "Ấm Gia Đình" (cam đào) của web. Tuy nhiên `src/theme/colors.ts` đã được đổi toàn bộ sang bảng màu "Ấm Gia Đình" (cùng thời điểm với commit dựng hệ thống tài liệu này, `1e9b306`) — không chỉ `primary`, mà cả nền, chữ, tint đều lấy theo tông cam đào/kem ấm của web, với comment trong file nêu rõ chủ đích "đồng bộ nhận diện với web". Đây là một rebrand có chủ ý, đã hoàn thiện và nhất quán (kể cả điều chỉnh lại `textMuted` để đạt WCAG AA), chỉ là ADR-0001 chưa được cập nhật theo — review dự án ngày 2026-09-05 phát hiện mâu thuẫn này và người dùng xác nhận giữ code, sửa lại tài liệu.

## Decision

- Cả 2 frontend dùng chung **1 nhận diện thương hiệu**: "Ấm Gia Đình" (cam đào `#C2410C` + vàng đồng, nền kem ấm).
- Mỗi module **vẫn giữ token file riêng** (`src/theme/colors.ts` cho app, `web/tailwind.config.ts` cho web) — không dùng chung 1 file, không import trực tiếp giá trị màu từ module kia. Lý do: 2 nền tảng vẫn có ngữ cảnh UI khác nhau (app: đơn giản/1 chạm cho chế độ Ông bà; web: không gian duyệt/quản lý nhiều lớp) nên có thể lệch nhẹ về sắc độ/token phụ (vd. web có thêm `sage` cho sức khoẻ, app hiện chưa có).
- ADR-0001 được đánh dấu **Superseded by ADR-0005** — không xoá, giữ làm lịch sử quyết định cũ.

## Alternatives Considered

- Revert app về xanh dương như ADR-0001 — bị loại vì rebrand cam đào đã triển khai đầy đủ, nhất quán, đã qua kiểm tra tương phản WCAG; revert sẽ là công sức lớn để quay lại trạng thái cũ mà không có lý do sản phẩm mới nào được nêu ra.
- Gộp chung 1 file token cho cả 2 module — bị loại, giữ nguyên lý do tách frontend ban đầu của ADR-0001 (2 ngữ cảnh UI khác nhau vẫn cần điều chỉnh token độc lập).

## Consequences

- `rules/ai-agent/change-safety.md` và `CLAUDE.md` (mục "Hai frontend... không trộn màu") cần đọc lại theo nghĩa mới: **không trộn code/token trực tiếp giữa 2 module**, không còn có nghĩa "phải khác tông màu".
- `Rule/01-mau-sac-app.md` (bảng màu app) đã lỗi thời (còn ghi giá trị xanh dương cũ) — cập nhật lại theo `src/theme/colors.ts` hiện tại trong cùng đợt sửa này.
- PR đổi màu sau này: vẫn sửa đúng token file của module đang sửa, không copy hex trực tiếp giữa `src/` và `web/` dù 2 bên cùng tông — mỗi bên tự quyết định giá trị cụ thể cho token của mình.
