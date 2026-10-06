# TASK-037

## Title

Spike: thư viện bố cục + render cây phả hệ (web) và khả thi trên di động

## Goal

Chọn cách vẽ cây phù hợp trước khi viết giao diện thật. Cây có hôn nhân/tái hôn là **đồ thị có hướng không vòng**, không phải cây thuần; cần chịu được 500–2000 nút, kéo/thu phóng mượt, và xem được trên điện thoại.

## Scope

- So sánh tối thiểu 3 phương án trên cùng bộ dữ liệu mẫu (TASK-036, mở rộng giả lập tới 500 và 2000 người): (a) `d3-hierarchy` + SVG tự dựng (cây hậu duệ/tổ tiên, cặp vợ chồng làm một nút gộp), (b) `dagre` hoặc `elkjs` (bố cục đồ thị phân tầng), (c) `reactflow`/`@xyflow/react` (có sẵn kéo/thu phóng/minimap). Có thể thêm (d) canvas thuần nếu SVG chậm.
- Đo: thời gian bố cục, FPS khi kéo/thu phóng, kích thước bundle (gzip), độ khó làm "thu gọn/mở rộng nhánh" và "tập trung vào 1 người (tổ tiên n đời / hậu duệ n đời)", độ đẹp khi tái hôn + con riêng.
- Khả thi di động: `react-native-svg` + `react-native-gesture-handler`/`reanimated` (đã có gesture-handler + reanimated; **chưa có** `react-native-svg`) — thử vẽ 200 nút; quyết định dùng lại thuật toán bố cục ở phía server hay client.
- Kết luận ghi vào ADR-0016 (D-TREE-8) kèm bảng số liệu và quyết định dùng chung bố cục giữa web/mobile hay không. Mã spike để trong nhánh riêng, **không** merge vào `master`.

## Dependencies

Cần dữ liệu mẫu của TASK-036 (có thể dùng bản nháp). **Chặn** TASK-043, TASK-048, TASK-050.

## Affected Modules

Tài liệu (ADR-0016); nhánh spike `spike/family-tree-layout` (không vào master).

## Acceptance Criteria

- Bảng so sánh ≥ 3 phương án với số đo thật ở 60 / 500 / 2000 nút.
- Phương án được chọn có prototype hiển thị đúng: tái hôn (2 vợ), con riêng, người không có cha/mẹ trong cây (gốc phụ), nhiều gốc.
- Quyết định rõ cho di động (cùng thuật toán hay riêng) và danh sách phụ thuộc mới cần thêm vào `web/package.json` / `package.json` (kèm giấy phép).

## Testing

Đo trên máy cấu hình trung bình + một điện thoại Android tầm trung; ghi số đo vào ADR.

## Documentation

Cập nhật ADR-0016 (D-TREE-8) + `docs/project/family-tree-plan.md`.

## Status

DECIDED (2026-10-06) — chọn bố cục tự dựng (không spike thư viện ngoài), ghi tại ADR-0016 D-TREE-8
