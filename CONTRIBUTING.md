# Contributing to Golden Memories

## Quy trình làm việc

1. Tạo branch từ `master`: `git checkout -b feat/ten-tinh-nang`
2. Commit nhỏ, rõ ràng theo [Conventional Commits](https://www.conventionalcommits.org/)
3. Push branch và tạo Pull Request vào `master`
4. Đợi review và merge

## Naming convention cho branch

| Loại       | Pattern                  | Ví dụ                         |
|------------|--------------------------|-------------------------------|
| Feature    | `feat/ten-tinh-nang`   | `feat/calendar-lunar`       |
| Fix        | `fix/mo-ta-bug`        | `fix/otp-timezone`          |
| Docs       | `docs/ten-tai-lieu`    | `docs/api-auth`             |
| Chore      | `chore/mo-ta`          | `chore/update-deps`         |
| Security   | `security/mo-ta`       | `security/rate-limit`       |

## Commit message format

```
<type>(<scope>): <description>

[optional body]
```

Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `perf`, `security`

## Code style

- TypeScript strict mode, không dùng `any`
- Không hardcode màu — dùng token từ `theme.ts`
- Component function, không dùng class
- Xem chi tiết tại `rules/`
