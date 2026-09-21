# DevOps Rules

## Git — quy tắc nhánh (bắt buộc)

**`master` là nhánh chính. Mọi thay đổi đều được merge vào `master`. Chỉ khi chắc chắn không có lỗi mới merge `master` vào `autodeploy`** — merge vào `autodeploy` nghĩa là **tự động deploy lên production** (VPS tự pull + build, xem [`../../deploy/autodeploy/README.md`](../../deploy/autodeploy/README.md)).

```
feat/* · fix/* · chore/*  ──merge --no-ff──▶  master  ──(khi chắc chắn không lỗi) merge --ff-only──▶  autodeploy  ──▶  production
```

- **Không commit thẳng vào `master`** — làm trên branch riêng: `feat/timeline`, `fix/...`, `chore/...`, rồi merge vào `master` bằng `git merge --no-ff`.
- **Không commit thẳng vào `autodeploy`** — nhánh này chỉ nhận merge từ `master` (`git merge --ff-only master`), nên `autodeploy` luôn là bản `master` đã được chọn để phát hành, không bao giờ đi trước `master`.
- **Hotfix cũng đi qua `master`** rồi mới vào `autodeploy`. Không force-push (`--force`) và không rebase `master`/`autodeploy`.
- **"Chắc chắn không có lỗi" = đủ tất cả** trước khi merge vào `autodeploy`:
  1. Server: `cd server && npm test && npx tsc --noEmit` sạch.
  2. Web: `cd web && npx tsc --noEmit && npm run build && npm run lint` sạch.
  3. Migration mới (nếu có) đã được xem lại, tương thích ngược (rollback của autodeploy chỉ hoàn tác code, không hoàn tác DB).
  4. Người dùng đã xác nhận (xem ảnh chụp / thử thật) và đồng ý deploy đợt này.
- Sau khi push `autodeploy`, theo dõi nhật ký `/home/deploy/autodeploy/autodeploy.log` trên VPS tới khi thấy `THÀNH CÔNG` (hoặc `ROLLBACK`/`THẤT BẠI` → sửa trên nhánh mới, qua `master` lại).
- Message commit rõ ràng, mô tả thay đổi thật (xem quy ước gần đây trong `git log`, ví dụ prefix theo file/route bị sửa).

## CI/CD

Trạng thái: PLANNED — chưa có pipeline CI/CD tự động. Kiểm tra trước khi merge hiện làm thủ công: `npx tsc --noEmit` (từng module) + test liên quan.

## Release

Xem [`../../docs/workflow/release.md`](../../docs/workflow/release.md).

## Rollback

Trạng thái: PLANNED — deploy VPS dùng Docker (hoặc PM2), rollback hiện làm thủ công (`git checkout` version trước + rebuild). Chưa có quy trình rollback tự động được ghi nhận.
