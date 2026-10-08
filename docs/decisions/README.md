# Architecture Decision Records (ADR)

Ghi lại các quyết định kiến trúc quan trọng, không đảo ngược ngầm — sửa hướng đi thì thêm ADR mới, không sửa đè ADR cũ (đánh dấu Superseded nếu cần).

Template: [template.md](template.md)

## Danh sách

| ADR | Tiêu đề | Trạng thái |
|---|---|---|
| [0001](ADR-0001-two-frontend-brand-separation.md) | Hai frontend, hai nhận diện màu tách biệt | Superseded by 0005 |
| [0002](ADR-0002-lunar-calendar-dual-storage.md) | Lưu Âm lịch song song solar + lunar + is_leap_month | Accepted |
| [0003](ADR-0003-deploy-minipc-cloudflare-tunnel.md) | Deploy: mini PC tại nhà + Cloudflare Tunnel | Superseded by 0006 |
| [0004](ADR-0004-zustand-over-redux-context.md) | State management: Zustand, không Redux/Context API | Accepted |
| [0005](ADR-0005-unified-warm-brand-identity.md) | Hợp nhất nhận diện màu "Ấm Gia Đình" cho cả 2 frontend | Accepted |
| [0006](ADR-0006-deploy-vps-nhanhoa.md) | Deploy: VPS Nhân Hòa (thay mini PC) | Accepted |
| [0007](ADR-0007-web-figma-redesign.md) | Web đổi nhận diện theo thiết kế Figma | Accepted |
| [0008](ADR-0008-admin-tach-domain-rieng.md) | Tách admin sang tên miền riêng, 1 tài khoản cố định | Accepted |
| [0009](ADR-0009-autodeploy-branch.md) | Tự động deploy khi có commit mới ở nhánh `autodeploy` | Accepted |

| [0010](ADR-0010-elder-first-pairing-today.md) | Hướng elder-first: ghép ông bà bằng link/QR, PWA, màn "Hôm nay" | Accepted |
| [0011](ADR-0011-mo-hinh-gia-dinh-2-cap.md) | Mô hình gia đình 2 cấp: Dòng họ chứa nhiều Gia đình nhỏ | Accepted |
| [0012](ADR-0012-suc-khoe-cross-nhanh.md) | Xem sức khỏe cross-nhánh trong cùng dòng họ (chỉ đọc) | Accepted |
| [0013](ADR-0013-hien-thi-nhanh-thong-ke.md) | Gắn nhãn nhánh cho nội dung cross-nhánh + thống kê dòng họ | Accepted |
| [0014](ADR-0014-gop-trang-dong-ho-thanh-vien.md) | Gộp trang Dòng họ + Thành viên, đưa lên điều hướng chính | Accepted |
| [0015](ADR-0015-tich-hop-ai-openrouter.md) | Tích hợp AI qua OpenRouter: TTS (đã làm) + lộ trình giọng nói/ảnh/chữ | Accepted |
| [0016](ADR-0016-cay-gia-pha.md) | Cây dòng họ (phả hệ): "người" + quan hệ cha mẹ–con / vợ chồng, tách khỏi tài khoản | Proposed |
