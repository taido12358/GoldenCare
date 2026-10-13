# Review — Golden Memories / GoldenCare

Thư mục này chứa tất cả các tài liệu review của dự án.

---

## Cấu trúc

```
review/
├── code-review/               Code review + security audit
│   ├── 01_EXECUTIVE_SUMMARY.md
│   ├── 02_FULL_CODE_REVIEW.md
│   ├── 03_LOGIN_SECURITY_AUDIT.md
│   ├── 04_API_SECURITY_AUDIT.md
│   ├── 05_TEST_RESULTS.md
│   ├── 06_FINDINGS.md
│   ├── 07_BETA_READINESS.md
│   ├── 08_REMEDIATION_PLAN.md
│   └── logs/                  Lịch sử các lần review  ← RULE
│       ├── README.md          Quy tắc + bảng lịch sử
│       ├── 2026-10-13_code-review.md
│       ├── 2026-09-30_review-full.md
│       └── 2026-08-22_review.md
│
├── operational/               Nhật ký vận hành
│   ├── DOCKER-STATUS.md
│   ├── FIXES-APPLIED.md
│   └── logs/                  Lịch sử các lần review vận hành  ← RULE
│       └── README.md          Quy tắc + bảng lịch sử
│
└── ux-audit/                  UX audit
    ├── README.md              Executive summary + điểm số
    ├── personas.md            8 persona người dùng
    ├── feature-inventory.md   Kiểm kê 52 route + tính năng
    ├── usability-findings.md  14 findings (P1/P2/P3)
    ├── task-test-matrix.md    Ma trận 8 tác vụ × 8 persona
    ├── improvement-roadmap.md Lộ trình quick wins + dài hạn
    ├── usability-test-plan.md Kịch bản test với người dùng thật
    ├── screenshots/           Ảnh chụp màn hình Figma + browser
    └── logs/                  Lịch sử các lần UX audit  ← RULE
        └── README.md          Quy tắc + bảng lịch sử
```

> **Quy tắc chung cho `logs/`:** Mỗi lần review → thêm file `YYYY-MM-DD_<mô-tả>.md`. Không sửa file cũ.

---

## Điểm đọc nhanh

| Muốn biết | Đọc file |
|---|---|
| Tổng quan sức khỏe code + security | `code-review/01_EXECUTIVE_SUMMARY.md` |
| Lỗi bảo mật cụ thể | `code-review/06_FINDINGS.md` |
| Sẵn sàng beta chưa? | `code-review/07_BETA_READINESS.md` |
| Kế hoạch fix bảo mật | `code-review/08_REMEDIATION_PLAN.md` |
| Người dùng gặp khó khăn gì | `ux-audit/usability-findings.md` |
| Cần fix UX gì trước | `ux-audit/improvement-roadmap.md` |
| Cách test với người dùng thật | `ux-audit/usability-test-plan.md` |
