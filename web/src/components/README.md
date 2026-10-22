# web/src/components

Shared UI components dùng chung cho toàn bộ web app.

## Cấu trúc

| File/Folder | Mô tả |
|-------------|-------|
| `chat/` | Components cho tính năng trò chuyện AI |
| `familyTree/` | Components cây gia phả |
| `public/` | Components dùng cho trang public (landing, thiệp) |
| `Avatar.tsx` | Hiển thị ảnh đại diện, fallback initials |
| `Button.tsx` | Button chuẩn với variants (primary, ghost, danger) |
| `Card.tsx` | Container card với shadow/border |
| `Charts.tsx` | Wrapper recharts cho biểu đồ admin |
| `Modal.tsx` | Modal dialog với backdrop |
| `Spinner.tsx` | Loading indicator |
| `Toast.tsx` | Notification toast (success/error/info) |
| `TopBar.tsx` | Header navigation bar |
| `Layout.tsx` | Layout chính với sidebar/panel |

## Nguyên tắc

- Không import từ `pages/` hay `services/` — chỉ nhận props
- Không hardcode màu — dùng token từ `../config/theme.ts`
- Elder-friendly: tất cả interactive elements ≥ 44×44px touch target
- Accessibility: `aria-label` cho icon buttons, `role` cho semantic elements
