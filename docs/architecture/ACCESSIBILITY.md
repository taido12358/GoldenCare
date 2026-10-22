# Accessibility (A11y)

## Elder-First Design

Golden Memories được thiết kế cho người dùng 55+ (ông bà). Đây là ưu tiên số 1.

### Yêu cầu bắt buộc

- **Touch targets**: Tất cả interactive elements ≥ 44×44px
- **Font size**: Tối thiểu 16px, khuyến nghị 18px cho elder views
- **Contrast**: WCAG AA minimum (4.5:1 cho text thường, 3:1 cho large text)
- **Spacing**: Padding rộng hơn giữa các elements để tránh click nhầm
- **Error messages**: Thân thiện, tiếng Việt, không technical jargon

### Ngôn ngữ

Tất cả UI text cho elder phải đơn giản, tránh:
- Từ tiếng Anh (dùng "Tải ảnh lên" thay vì "Upload")
- Jargon kỹ thuật ("Server error" → "Có lỗi, thử lại nhé")
- Câu phức tạp nhiều từ

## Keyboard Navigation (Web)

- Tất cả interactive elements accessible qua Tab
- Focus visible rõ ràng (không bỏ `outline: none` nếu không có replacement)
- Skip links cho content chính

## Screen Reader

- `aria-label` cho icon buttons không có text
- `role` attributes cho semantic sections
- `alt` text cho tất cả ảnh có nghĩa (không phải decorative)

## Testing A11y

```bash
# Dùng axe DevTools extension trong Chrome
# Scan từng trang quan trọng
```

Checklist kiểm tra thủ công:
- [ ] Zoom 200% — không bị overlap
- [ ] Chỉ dùng keyboard — hoàn thành được task chính
- [ ] Contrast ratio pass WCAG AA
