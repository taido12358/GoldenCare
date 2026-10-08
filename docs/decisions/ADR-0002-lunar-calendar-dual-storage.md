# ADR-0002: Lưu Âm lịch song song solar + lunar + is_leap_month

Date: (giai đoạn thiết kế schema ban đầu)
Status: Accepted

## Context

Ứng dụng cần nhắc ngày giỗ/lễ theo Âm lịch, nhưng hiển thị và tính toán ngày Dương lịch tương ứng mỗi năm. Âm-Dương lệch nhau theo năm, đặc biệt với tháng nhuận.

## Decision

Mỗi sự kiện lưu **cả hai**: `solar_date` (DATE) và `lunar_month` + `lunar_day` (TINYINT) + `is_leap_month` (BOOLEAN). Cron 23:00 hàng đêm tính lại ngày Dương tương ứng cho năm hiện tại từ dữ liệu Âm lịch gốc.

## Alternatives Considered

- Chỉ lưu `lunar_month`/`lunar_day`, suy ra Dương lịch mỗi lần cần — bị loại vì tốn tính toán lặp lại và không xử lý đúng tháng nhuận nếu thiếu cờ `is_leap_month`.
- Chỉ lưu `solar_date` gốc, tính Âm lịch khi cần hiển thị — bị loại vì mất chính xác cho sự kiện lặp lại hàng năm theo Âm lịch (ví dụ giỗ luôn theo ngày Âm, không theo ngày Dương cố định).

## Consequences

- Không được xoá/bỏ qua field `is_leap_month` khi thêm sự kiện — thiếu nó sẽ làm lệch năm nhuận.
- Util `lunarCalendar.ts` (chuyển đổi Âm-Dương 1900–2100) là nguồn tính toán duy nhất, có test (`__tests__/lunarCalendar.test.ts`) — không viết logic chuyển đổi riêng ở nơi khác.
