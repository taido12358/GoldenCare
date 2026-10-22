# server/src/routes

Express route handlers — định nghĩa API endpoints.

## Danh sách routes

| File | Base path | Mô tả |
|------|-----------|-------|
| `auth.ts` | `/api/auth` | Đăng nhập, đăng ký, OTP, Google OAuth |
| `family.ts` | `/api/family` | Thành viên gia đình |
| `familyGroups.ts` | `/api/family-groups` | Nhóm gia đình, invite code |
| `familyTree.ts` | `/api/family-tree` | Cây gia phả CRUD |
| `calendar.ts` | `/api/calendar` | Sự kiện lịch |
| `memory.ts` | `/api/memories` | Kỷ niệm, ảnh |
| `health.ts` | `/api/health` | Hồ sơ sức khỏe |
| `greeting.ts` | `/api/greetings` | Lời chúc |
| `greetingCard.ts` | `/api/greeting-cards` | Thiệp chúc |
| `notification.ts` | `/api/notifications` | Thông báo |
| `subscription.ts` | `/api/subscription` | Gói dịch vụ |
| `upload.ts` | `/api/upload` | Upload file |
| `push.ts` | `/api/push` | Web push subscriptions |
| `admin.ts` | `/api/admin` | Admin panel (chỉ role admin) |
| `search.ts` | `/api/search` | Tìm kiếm |

## Pattern

```typescript
router.get('/', requireAuth, async (req, res) => {
  const data = await SomeService.getAll(req.user.familyId);
  res.json(data);
});
```

- Route chỉ validate input + gọi service — không có business logic
- Dùng `requireAuth` middleware cho tất cả protected routes
- Dùng `requireRole('admin')` cho admin-only routes
