# Code Review Guide

## Tiêu chí review

### Bắt buộc check

- [ ] Không có `any` TypeScript
- [ ] Không hardcode màu (phải dùng theme token)
- [ ] Elder-friendly: touch target ≥ 44×44px cho interactive elements
- [ ] Elder không thấy thông tin thanh toán/dung lượng
- [ ] Không xóa ảnh khi downgrade gói — chỉ block upload mới
- [ ] Không lỗi TypeScript compiler

### Nên check

- [ ] Xử lý loading và error state
- [ ] Responsive trên mobile (375px) và desktop
- [ ] Không break test hiện tại
- [ ] Commit message theo Conventional Commits

## Quy trình review

1. Tự review code trước khi tạo PR
2. PR phải có mô tả rõ ràng (dùng template)
3. Chờ review từ owner
4. Address tất cả comments trước khi merge

## Tips cho reviewer

- Focus vào logic và correctness, không chỉ style
- Comment constructive, không personal
- Nếu không chắc → hỏi, đừng reject ngay
- Approve chỉ khi thực sự confident code đúng
