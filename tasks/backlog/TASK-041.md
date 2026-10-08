# TASK-041

## Title

Module tính xưng hô tiếng Việt từ cây (bác/chú/cô/dì/cậu/mợ/thím/dượng, nội/ngoại, anh/chị/em)

## Goal

Cho hai người bất kỳ trong cây, trả về cách gọi **đúng văn hoá Việt** ("Bà là bà nội của bạn", "Ông là chú ruột (em trai của bố)", "Cô A là dì ruột"). Đây là điểm khác biệt của sản phẩm so với phả hệ chung nên phải có bộ test lớn và được người trong họ rà soát.

## Scope

- Module thuần (không DB) `server/src/services/familyTree/kinship.ts`: nhận đồ thị con (người + cạnh cha/mẹ + cạnh vợ/chồng + giới tính + ngày sinh/thứ tự anh em) và hai id, trả `{ term_from_a_to_b, term_from_b_to_a, path, side: 'noi'|'ngoai'|'khac', degree, explanation }`.
- Phủ: tổ tiên/hậu duệ (cố, kỵ, ông, bà, cha, mẹ, con, cháu, chắt, chút, chít), anh chị em ruột/cùng cha khác mẹ, bác/chú/cô (bên cha), cậu/dì (bên mẹ), thím/mợ/dượng/bác dâu/chú rể…, anh chị em họ, con dâu/con rể/bố mẹ vợ-chồng, quan hệ qua hôn nhân; phân biệt người lớn/nhỏ tuổi hơn (anh/chị vs em, bác vs chú theo **thứ tự so với cha/mẹ**); con nuôi/con riêng tính theo `kind`.
- Cách gọi **hai chiều** (A gọi B và B gọi A) và có chế độ "gọi theo người xem" (xưng hô từ góc nhìn của người dùng đăng nhập nếu đã liên kết nút — TASK-042).
- API `GET /v1/family-groups/:gid/persons/:pid/relation-to/:otherId` (dùng `GET …/tree/path` của TASK-040) trả kết quả + giải thích.
- Dữ liệu thiếu (không biết giới tính/thứ tự) → trả "chưa đủ dữ liệu để xác định" kèm điều cần bổ sung, **không đoán**.

## Dependencies

**Chặn bởi** TASK-040 (đường nối) và bộ dữ liệu mẫu TASK-036. **Chặn** hiển thị xưng hô ở TASK-043/044.

## Affected Modules

`server/src/services/familyTree/kinship.ts` (mới), `server/src/routes/familyTree.ts`, `server/tests/kinship.test.ts` (mới), có thể dùng chung bảng thuật ngữ cho web (`web/src/utils/kinshipLabels.ts`).

## Acceptance Criteria

- Ma trận test ≥ 40 cặp quan hệ (từ dữ liệu mẫu), mỗi cặp có đáp án do người trong họ xác nhận; tất cả xanh.
- Bao phủ cả 2 chiều và đối xứng đúng (nếu A là "chú" của B thì B gọi A là "chú" và A gọi B là "cháu").
- Thiếu giới tính/thứ tự → thông báo thiếu dữ liệu, không trả kết quả sai.
- Chạy < 5 ms/cặp trên cây 2000 người (bản đồ thu gọn quanh đường nối).

## Testing

Unit test thuần (không DB) + một test tích hợp route với mock DB.

## Documentation

Bảng thuật ngữ + quy tắc trong `docs/project/family-tree-plan.md` (hoặc `docs/project/kinship-rules.md`).

## Status

IMPLEMENTED (2026-10-06) — module kinship + route relation-to; bảng quy tắc: docs/project/kinship-rules.md (chờ người trong họ rà soát)
