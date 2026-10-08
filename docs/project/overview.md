# Project Overview — Golden Memories

**Golden Memories** là ứng dụng FamilyTech kết nối gia đình nhiều thế hệ tại Việt Nam: lưu giữ kỷ niệm, lịch Âm & ngày giỗ, lời chúc và theo dõi sức khỏe ông bà.

## Hai vai người dùng

- **Con cháu** (`role: grandchild`, `admin`/`member` trong `family_members`): người thiết lập, upload nội dung, chi trả — giao diện đầy đủ.
- **Ông bà** (`role: elder`): người dùng cuối 55+ — giao diện tối giản, chữ to, 1 chạm, không menu nhiều tầng. Luật UX bắt buộc: [`../../Rule/05-ux-ong-ba.md`](../../Rule/05-ux-ong-ba.md).

## Bốn tính năng cốt lõi (theo thứ tự ưu tiên)

1. **Widget màn hình chính** — điểm chạm hàng ngày, sản phẩm quan trọng nhất.
2. **Dòng thời gian kỷ niệm** — upload ảnh, gom theo sự kiện.
3. **Lịch Âm thông minh** — ngày giỗ, lễ truyền thống, nhắc nhở.
4. **Hệ thống lời chúc & sức khỏe** — gửi lời chúc, theo dõi bước chân, uống thuốc.

Danh sách chức năng đã code chi tiết (nguồn cập nhật thường xuyên hơn file này): [`../../taido/ChucNang.md`](../../taido/ChucNang.md).

## Business requirements

→ [requirements.md](requirements.md)

## Đặc tả yêu cầu gốc (SRS)

→ [`../../taido/doc/SRS/SRS.md`](../../taido/doc/SRS/SRS.md), sơ đồ ngữ cảnh: [`../../taido/doc/SRS/ContextDiagram.md`](../../taido/doc/SRS/ContextDiagram.md)

## Kế hoạch nâng cấp UI/UX & chức năng còn thiếu

→ [ui-ux-upgrade-plan.md](ui-ux-upgrade-plan.md) — đánh giá hiện trạng, Design System 2.0 cho cả 2 nền tảng, danh sách chức năng đề xuất bổ sung, lộ trình triển khai theo giai đoạn.
