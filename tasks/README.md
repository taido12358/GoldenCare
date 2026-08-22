# Tasks Index

| Thư mục | Nội dung |
|---|---|
| [state/](state/current-state.md) | Trạng thái hiện tại, phase, blockers |
| [active/](active/current-task.md) | Task đang làm |
| [backlog/](backlog/README.md) | Việc chưa bắt đầu, đã xác định |
| [completed/](completed/README.md) | Task đã hoàn thành + verified |
| [blocked/](blocked/README.md) | Task đang chờ (thường chờ hạ tầng/tài khoản người dùng) |

Mỗi task là 1 file riêng, format:

```
# TASK-XXX

## Title
## Goal
## Scope
## Dependencies
## Affected Modules
## Acceptance Criteria
## Testing
## Documentation
## Status
```

Status dùng đúng 1 trong: `PLANNED · SCAFFOLDED · IN_PROGRESS · IMPLEMENTED · TESTED · VERIFIED · PRODUCTION_READY · BLOCKED · DEPRECATED`. Không dùng "DONE" nếu chưa verified thật (build + chạy thử, không chỉ đọc code).
