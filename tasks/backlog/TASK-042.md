# TASK-042

## Title

Backend: liên kết người trên cây ↔ tài khoản (nhận nút, duyệt, mời, tạo từ thành viên có sẵn)

## Goal

Nối "nút trên cây" với "tài khoản đăng nhập" để: người dùng biết mình ở đâu trên cây, xưng hô tính từ góc nhìn của họ, và nhận lời mời tham gia từ chính nút trên cây.

## Scope

- Nhận nút: `POST /:gid/persons/:pid/claim` (tài khoản trong dòng họ xin nhận một nút chưa có `user_id`) → `person_claims.status='pending'`; quản trị duyệt/từ chối: `POST /:gid/claims/:cid/approve|reject`. Một tài khoản chỉ liên kết **một** nút trong một dòng họ (UNIQUE ở TASK-038); duyệt thành công đặt `persons.user_id`.
- Liên kết trực tiếp bởi quản trị: `PUT /:gid/persons/:pid/link-user {user_id}` / `DELETE …/link-user` (chỉ chọn trong thành viên dòng họ; không liên kết tài khoản ngoài dòng họ).
- Tự tạo nút từ thành viên: `POST /:gid/persons/bootstrap` — từ `group_members`/`family_members` (tên, `birth_date`, `gender`, `avatar_url`, nhánh) tạo `persons` + liên kết, **bỏ qua người đã có nút**, trả báo cáo; chưa tạo quan hệ (người dùng nối ở giao diện).
- "Mời người này" từ nút chưa có tài khoản: tái dùng mã mời gia đình / luồng tạo tài khoản ông bà bằng QR có sẵn (`pairing.ts`) — chỉ trả URL/mã phù hợp, không tạo luồng đăng nhập mới.
- Thông báo (trong app) cho quản trị khi có yêu cầu nhận nút; cho người xin khi được duyệt/từ chối.
- Khi người dùng rời dòng họ/xoá tài khoản: gỡ `user_id` khỏi nút, **giữ nút** (người vẫn thuộc cây); khi `DELETE /auth/me` đã ẩn danh hoá tài khoản thì nút giữ tên hiển thị đã nhập.

## Dependencies

**Chặn bởi** TASK-039, 040. **Chặn** TASK-044 (liên kết trong hồ sơ), 045 (dựng từ thành viên).

## Affected Modules

`server/src/routes/familyTree.ts`, `server/src/services/familyTree/claims.ts` (mới), `server/src/utils/notify.ts` (loại thông báo mới `tree_claim`), `server/src/routes/auth.ts` (xoá tài khoản), web `notificationService.ts`/`NotificationsPage.tsx` (loại thông báo mới).

## Acceptance Criteria

- Tài khoản không thuộc dòng họ không xin/nhận được nút; một tài khoản không nhận hai nút; hai người xin cùng một nút → chỉ một được duyệt.
- `bootstrap` chạy lại không tạo trùng (idempotent); người đã mất/không tài khoản không bị đụng tới.
- Thành viên thường không duyệt được yêu cầu (403); quản trị nhánh chỉ duyệt nút thuộc nhánh mình.
- Xoá tài khoản không làm mất nút trên cây.

## Testing

Test route (mock DB) + A-vs-B; kịch bản `bootstrap` trên MySQL tạm với dữ liệu mẫu.

## Documentation

OpenAPI; `docs/project/family-tree-plan.md`.

## Status

IMPLEMENTED (2026-10-06) — routes/familyTreeClaims.ts; verify trên MySQL tạm + test tự động
