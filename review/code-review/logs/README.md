# Lịch sử kiểm tra dự án

Mỗi lần review toàn bộ dự án (code, security, beta readiness) → thêm 1 file mới theo định dạng:

```
YYYY-MM-DD_<mô-tả-ngắn>.md
```

## Lịch sử

| Ngày | File | Nội dung |
|---|---|---|
| 2026-08-22 | [2026-08-22_review.md](2026-08-22_review.md) | Review toàn diện lần đầu — code + security + deploy |
| 2026-09-30 | [2026-09-30_review-full.md](2026-09-30_review-full.md) | Review đầy đủ trước beta — 125 endpoints, schema, cấu hình |
| 2026-10-13 | [2026-10-13_code-review.md](2026-10-13_code-review.md) | Review toàn diện 17 tiêu chí — 4 logic bug, 2 missing index critical, security audit, scalability |

## Quy tắc

- Không sửa file cũ — mỗi ngày review là snapshot bất biến.
- File mới nhất = trạng thái gần nhất được kiểm tra.
- Review có nhiều file (01-08) → tổng hợp 1 entry vào bảng trên, trỏ vào thư mục cha.
