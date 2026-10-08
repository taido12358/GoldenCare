# ADR-0012: Xem sức khỏe cross-nhánh trong cùng dòng họ (chỉ đọc)

- **Trạng thái:** Accepted (quyết định kiến trúc đã chốt, đang triển khai — xem tiến độ [`../project/family-hierarchy-plan.md`](../project/family-hierarchy-plan.md) mục sức khỏe cross-nhánh)
- **Ngày:** 2026-09-22
- **Liên quan:** [ADR-0011](ADR-0011-mo-hinh-gia-dinh-2-cap.md) (mô hình gia đình 2 cấp — điều kiện tiên quyết), [ADR-0010](ADR-0010-elder-first-pairing-today.md) (care loop, `users.share_health`)

## Bối cảnh

Sau ADR-0011, 1 dòng họ (`family_groups`) có thể chứa nhiều gia đình nhỏ (`families`) mà mỗi nhánh chỉ ghép 1-2 ông/bà với 1 cháu (mô hình elder-first pairing, ADR-0010) — vd dòng họ 10 người, cháu A ghép ông nội ở nhánh 1, cháu B ghép bà ngoại ở nhánh 2. Tính năng sức khỏe hiện tại (`server/src/routes/health.ts`, hàm `sameFamily()`) chỉ cho xem trong đúng 1 `family_id` — cháu A không xem được sức khỏe bà ngoại dù cùng 1 dòng họ.

Người dùng (chủ đồ án) yêu cầu mở rộng: cháu xem được sức khỏe ông/bà ở nhánh khác cùng dòng họ, kèm màn tổng hợp "Ông bà cả họ hôm nay thế nào".

## Quyết định

**Thêm 1 cột mới `users.health_share_scope ENUM('family','group') DEFAULT 'family'`** — không đổi ý nghĩa `users.share_health` (vẫn là công tắc tổng bật/tắt). Đúng idiom đã dùng cho `visibility_scope` ở `memories`/`calendar_events` (ADR-0011): mặc định giữ hành vi cũ, ông/bà tự chọn mở rộng, không tự động.

**Chỉ mở rộng quyền XEM (GET), không mở rộng quyền QUẢN LÝ** — cháu nhánh khác xem được thuốc/nước/bước chân nhưng KHÔNG thêm/sửa/xóa thuốc hộ ông bà nhánh khác (giữ nguyên `sameFamily()`/`assertAccessToUser` cho mọi route ghi). Lý do: yêu cầu gốc chỉ là "thấy thông tin", mở quyền quản lý là bước nhảy quyền lớn hơn nhiều, không cần thiết và tăng rủi ro (ai cũng sửa được thuốc của ai).

**Thông báo (`careAlerts.ts`) KHÔNG mở rộng theo dòng họ** — nhắc thuốc/mất kết nối vẫn chỉ trong nhánh, tránh làm phiền cả dòng họ mỗi khi 1 người uống thuốc/bỏ lỡ liều. Chỉ đường XEM chủ động (khi cháu mở màn tổng hợp) mới mở rộng, không phải đẩy thông báo tự động.

**API tổng hợp mới** `GET /v1/family-groups/:gid/elders/today` — gate bằng `requireGroupAccess` (middleware có sẵn từ ADR-0011), trả về TẤT CẢ ông bà trong dòng họ (gồm cả nhánh của chính người gọi, không chỉ nhánh khác) — 1 màn duy nhất, không bắt người dùng xem 2 chỗ.

**Tính năng "cháu tham gia nhiều nhánh" (family switcher) tách riêng, không làm cùng đợt này** — dù DB đã hỗ trợ sẵn (`family_members` unique theo cặp, không theo user), UI switcher hoàn toàn chưa có ở cả 2 nền tảng. Cross-nhánh visibility (ADR này) giải quyết đúng yêu cầu chính ("xem được") mà không cần cháu phải chính thức tham gia (`family_members`) từng nhánh — tách biệt "xem" khỏi "là thành viên", đơn giản hơn, ít rủi ro hơn. Ghi backlog TASK-021 riêng, ưu tiên sau.

**Nhân tiện vá lỗ hổng có sẵn ở mobile**: app di động hiện hoàn toàn chưa có màn đồng ý/tắt chia sẻ sức khỏe (web đã có `HealthConsentCard.tsx`/`HealthSharingToggle.tsx` từ ADR-0010 giai đoạn 2) — làm luôn trong TASK-020 vì đang code đúng khu vực này, tránh phải quay lại lần nữa.

## Alternatives Considered

- **Bảng ACL chi tiết `health_share_grants(user_id, family_id)`** (chọn từng nhánh cụ thể được xem, không phải on/off cả dòng họ): đúng bản chất hơn nhưng phức tạp hóa không cần thiết ở quy mô đồ án (dòng họ ~10 người) — cùng lý do ADR-0011 từ chối bảng `relationships` chi tiết. Không chọn cho bản đầu; cột enum đơn giản vẫn mở đường thêm ACL bảng riêng sau nếu cần, không phá gì.
- **Tự động mở rộng theo dòng họ khi `share_health=1`** (không cần cột scope riêng, cứ cùng dòng họ là thấy): vi phạm nguyên tắc đồng ý — ông bà bật chia sẻ với ý định "chỉ nhà mình" không nên tự động lộ ra cả 10 người chỉ vì nằm chung 1 dòng họ. Không chọn.
- **Mở cả quyền quản lý (không chỉ xem) cho cháu nhánh khác**: vượt quá yêu cầu gốc, tăng rủi ro (nhiều người có thể sửa/xóa thuốc của 1 ông bà), không chọn — có thể cân nhắc sau nếu có yêu cầu rõ ràng.

## Consequences

- (+) Migration an toàn: chỉ thêm 1 cột, mặc định giữ nguyên hành vi cũ, không đổi FK/route ghi nào.
- (+) Đúng yêu cầu: cháu xem được sức khỏe ông bà nhánh khác cùng dòng họ, có màn tổng hợp.
- (+) Tách bạch rõ "xem" (mở rộng) và "quản lý" (giữ nguyên nhánh) — giảm rủi ro.
- (+) Vá luôn lỗ hổng thiếu consent UI ở mobile, không để nợ kỹ thuật kéo dài.
- (−) Chưa có UI cho cháu chính thức tham gia nhiều nhánh (TASK-021, làm sau) — nếu cháu muốn ĐĂNG kỷ niệm/sự kiện riêng cho nhánh khác (không chỉ xem sức khỏe), vẫn cần task đó.
- (−) `health_share_scope` là cờ toàn cục theo từng ông/bà (không phân biệt "cho cháu X xem nhưng không cho cháu Y") — chấp nhận được ở quy mô đồ án, có thể làm ACL chi tiết hơn sau nếu cần.
