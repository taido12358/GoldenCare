# TASK-047

## Title

Xuất "gia phả" (PDF/ảnh in được) + nhập/xuất GEDCOM

## Goal

Dòng họ có thể (a) in/lưu cây thành tài liệu gia phả đẹp để cất giữ hoặc phát cho người lớn tuổi, (b) chuyển dữ liệu từ/đến các phần mềm phả hệ khác bằng chuẩn GEDCOM, không bị khoá dữ liệu.

## Scope

- Xuất PDF/ảnh: chọn phạm vi (toàn cây / hậu duệ của một người / tổ tiên n đời), kiểu trình bày (sơ đồ cây khổ A3/A4 nhiều trang, hoặc danh sách theo đời "đời 1, đời 2…" kiểu sổ gia phả), có tiêu đề dòng họ, ngày xuất, chú thích. Sinh ở **client** (in từ SVG/canvas) để không đưa dữ liệu ra dịch vụ ngoài; tôn trọng riêng tư (người đang sống chỉ hiện đúng phần được phép với người xuất).
- GEDCOM 5.5.1: xuất (`INDI`, `FAM`, `BIRT/DEAT`, `NAME`, `SEX`, `NOTE`; ngày thiếu/âm lịch xuất vào `NOTE` + ngày dương quy đổi nếu có) và nhập (phân tích, bước xem trước `dry_run`, ánh xạ nhánh, phát hiện trùng với người đã có, báo lỗi từng bản ghi); mã hoá UTF-8, dấu tiếng Việt đúng.
- API: `GET /:gid/export/gedcom`, `POST /:gid/import/gedcom?dry_run=1` (giới hạn kích thước 5 MB, 5000 người, có hạn mức tốc độ); chỉ `group_admin`.
- Không phụ thuộc thư viện nặng khi không cần; nếu dùng parser GEDCOM bên thứ ba phải kiểm giấy phép + cô lập (không `eval`).

## Dependencies

**Chặn bởi** TASK-040, 043, 045 (dùng chung bước xem trước/trùng). Độc lập với 041.

## Affected Modules

`server/src/services/familyTree/gedcom.ts` (mới), `server/src/routes/familyTree.ts`, `web/src/components/familyTree/ExportDialog.tsx`, `ImportGedcomDialog.tsx`, `web/src/utils/printTree.ts`.

## Acceptance Criteria

- Xuất rồi nhập lại vào dòng họ trống cho cây **tương đương** (số người, cạnh cha mẹ, cặp vợ chồng, ngày) — kiểm bằng test vòng khứ hồi trên dữ liệu mẫu.
- Mở được file GEDCOM xuất ra bằng ít nhất 1 phần mềm phổ biến (kiểm tay) mà không lỗi.
- Nhập file lỗi/có ký tự lạ/quá lớn bị từ chối an toàn với thông báo rõ; không thể dùng nhập để tạo vòng lặp quan hệ (kiểm ràng buộc như TASK-040).
- PDF in đúng dấu tiếng Việt, đủ nhiều trang, không cắt thẻ giữa chừng.

## Testing

Test vòng khứ hồi + test phân tích GEDCOM mẫu (bao gồm file thật ẩn danh); kiểm thử bảo mật nhập (tệp độc hại, kích thước, vòng lặp).

## Documentation

`docs/project/family-tree-plan.md`; hướng dẫn nhập/xuất.

## Status

IMPLEMENTED (2026-10-07) — GEDCOM 5.5.1 xuất/nhập (dry_run, gộp người đã có, khứ hồi đã kiểm trên MySQL thật), sổ gia phả + sơ đồ in/lưu PDF ở trình duyệt (client), dữ liệu in đã che theo quyền. Chưa làm: PDF nhiều trang A3/A4 cắt thẻ theo trang (hiện sơ đồ vừa 1 trang A3), kiểm tra mở file .ged bằng phần mềm phả hệ khác (cần kiểm tay)
