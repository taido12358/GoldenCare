# ADR-0009: Tự động deploy khi có commit mới ở nhánh `autodeploy`

- **Trạng thái:** Accepted (chưa bật trên VPS cho tới khi người dùng đồng ý)
- **Ngày:** 2026-09-21
- **Bổ sung cho:** [ADR-0006](ADR-0006-deploy-vps-nhanhoa.md)

## Bối cảnh
Deploy VPS đang thủ công (tar → scp → build), dễ quên bước (chuẩn hoá CRLF, giữ `.env`). Người dùng muốn: tạo nhánh
`autodeploy`, VPS tự kiểm tra nhánh đó, tự pull và build lại.

## Quyết định
- Nhánh `autodeploy` là nhánh "phát hành lên production". Các nhánh khác không tự deploy.
- **`master` vẫn là nhánh chính**: mọi thay đổi merge vào `master`; chỉ khi chắc chắn không có lỗi mới `merge --ff-only` `master` vào `autodeploy` (không commit thẳng vào `autodeploy`, hotfix cũng đi qua `master`). Quy tắc chi tiết: `rules/devops/README.md`.
- Cơ chế: **systemd timer trên host VPS** chạy `deploy/autodeploy/autodeploy.sh` mỗi 2 phút (poll, không webhook —
  Cloudflare Tunnel là outbound-only, VPS không mở cổng nào ngoài SSH).
- Không dùng container watcher có `docker.sock` (quyền root tương đương trong container có internet).
- An toàn: khoá chạy đơn (`flock`), điều kiện môi trường (ổ đĩa, biến `ADMIN_*`), backup DB trước migration,
  chờ healthcheck, rollback về commit tốt gần nhất, đánh dấu commit hỏng để không lặp vô hạn.
- Repo private → VPS đọc qua SSH bằng **deploy key chỉ-đọc** (không dùng token cá nhân).
- `.gitattributes` ép LF cho `*.sh`, `Dockerfile*`, `*.conf`, compose, unit systemd.

## Hệ quả
- (+) Deploy = merge `master` vào `autodeploy` (`--ff-only`) rồi `git push origin autodeploy`; có nhật ký và rollback tự động.
- (−) Quyền ghi vào nhánh `autodeploy` = quyền chạy code trên production → bắt buộc branch protection.
- (−) Rollback chỉ hoàn tác code, không hoàn tác migration → migration phải tương thích ngược.
- (−) Độ trễ tối đa ~2 phút + thời gian build (lần đầu ~8 phút).
