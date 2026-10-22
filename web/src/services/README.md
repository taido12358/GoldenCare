# web/src/services

API service layer — tất cả HTTP calls đến backend đều đi qua đây.

## Danh sách services

| File | Domain |
|------|--------|
| `api.ts` | Base axios instance, interceptors, auth headers |
| `authService.ts` | Đăng nhập, đăng ký, OTP, Google OAuth |
| `familyService.ts` | Thành viên gia đình, pairing |
| `familyGroupService.ts` | Nhóm gia đình, invite |
| `familyTreeService.ts` | Cây gia phả CRUD |
| `calendarService.ts` | Sự kiện lịch âm/dương |
| `memoryService.ts` | Kỷ niệm, ảnh, upload |
| `healthService.ts` | Hồ sơ sức khỏe, BMI, thuốc |
| `greetingService.ts` | Lời chúc, thiệp |
| `notificationService.ts` | Thông báo push |
| `subscriptionService.ts` | Gói dịch vụ, thanh toán PayOS |
| `aiService.ts` | Tích hợp AI (digest, gợi ý) |
| `searchService.ts` | Tìm kiếm toàn cục |
| `uploadService.ts` | Upload file lên Cloudflare R2 |

## Pattern

```typescript
// Tất cả functions đều async và throw error có message rõ ràng
export async function getMemories(familyId: string): Promise<Memory[]> {
  const { data } = await api.get(`/families/${familyId}/memories`);
  return data;
}
```

- Không business logic ở đây — chỉ map request/response
- Lỗi được handle ở `api.ts` interceptor
