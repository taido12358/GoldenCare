# Git Branching Strategy

## Branches chính

| Branch | Mô tả | Merge vào |
|--------|-------|-----------|
| `master` | Branch production-ready | — |
| `autodeploy` | Trigger deploy tự động | — |

## Branch naming

| Loại | Pattern | Ví dụ |
|------|---------|-------|
| Feature | `feat/ten` | `feat/calendar-lunar` |
| Fix | `fix/ten` | `fix/otp-timezone` |
| Security | `security/ten` | `security/rate-limit` |
| Docs | `docs/ten` | `docs/api-auth` |
| Chore | `chore/ten` | `chore/update-deps` |
| Performance | `perf/ten` | `perf/tab-switch` |

## Quy trình

```
feature branch → master → autodeploy (production)
```

1. Tạo branch từ `master`
2. Làm việc trên branch
3. PR vào `master`
4. Sau khi test: merge `master` → `autodeploy`

## Quy tắc bất biến

- **Không commit thẳng vào `master` hoặc `autodeploy`**
- `autodeploy` chỉ nhận merge từ `master`, không bao giờ từ feature branch
- Xem [`rules/devops/README.md`](../../rules/devops/README.md) để biết thêm
