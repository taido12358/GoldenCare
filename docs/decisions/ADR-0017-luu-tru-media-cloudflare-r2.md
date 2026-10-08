# ADR-0017: Lưu trữ ảnh / ghi âm (và video) trên Cloudflare R2

Date: 2026-10-08
Status: **Proposed** — chưa quyết định, chưa triển khai

## Context

Ảnh, ghi âm "Kể chuyện", avatar và ảnh thuốc đang nằm ở thư mục `uploads/` (Docker volume) trên cùng VPS với MySQL, phục vụ bằng `express.static` tại `/static`. Hệ quả: mất VPS là mất ảnh (F-028), hạn mức dung lượng tin kích thước do client khai (F-019), URL công khai không thu hồi được (F-020), VPS gánh băng thông phục vụ ảnh. `STORAGE_PROVIDER=r2` có trong tài liệu nhưng chưa có code. Không có hỗ trợ video.

## Proposed Decision

1. Thêm tầng `storage` với hai bộ điều khiển `local` (giữ làm đường lui) và `r2` (S3 API), chọn bằng `STORAGE_PROVIDER`.
2. Tải lên bằng URL ký sẵn thẳng lên R2; kích thước thật lấy từ `HeadObject` để tính hạn mức.
3. Phục vụ qua tên miền riêng `media.goldenmemories.vn`, về sau chuyển sang truy cập riêng tư (Worker/URL ký).
4. Giữ `/static` ở chế độ đọc kép (local nếu còn, nếu không thì chuyển hướng sang R2) để URL cũ không gãy.
5. TTS tự sinh giữ local. Video xử lý riêng (ưu tiên Cloudflare Stream nếu làm).
6. Triển khai theo giai đoạn 0–4, mỗi giai đoạn cần chủ dự án cho phép.

## Consequences

- (+) Có bản lưu bền ngoài VPS, hết gánh băng thông ảnh, đóng F-019/F-020, mở đường cho file lớn/video; R2 không tính phí băng thông ra.
- (−) Thêm chi phí hạ tầng ngoài, một phụ thuộc nhà cung cấp, thêm dependency SDK S3, thêm bước di chuyển dữ liệu.
- Không quyết định này nào đổi hành vi production cho tới khi ADR chuyển sang Accepted.

Kế hoạch chi tiết, giai đoạn, rủi ro, danh sách quyết định: [docs/project/cloudflare-storage-plan.md](../project/cloudflare-storage-plan.md).
