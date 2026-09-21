# Release Workflow

- **Nhánh:** `master` là nhánh chính, mọi thay đổi (từ `feat/...`, `fix/...`) được merge vào `master` sau khi type/test sạch. **Chỉ khi chắc chắn không có lỗi** mới merge `master` → `autodeploy` (= tự deploy lên production). Không commit thẳng vào `master` hay `autodeploy`. Quy tắc đầy đủ và điều kiện "chắc chắn không lỗi": [`../../rules/devops/README.md`](../../rules/devops/README.md).
- App di động: build release đọc `GOLDENCARE_RELEASE_*` từ `gradle.properties` + `.env.production` (`envConfigFiles release=.env.production`).
- Backend: `npm run build` + `migrate:prod` + `seed:prod` (script trong `server/package.json`), chạy qua Docker (`docker-entrypoint.sh` tự migrate) hoặc PM2.
- Web: `npm run build` → serve qua nginx (`web/Dockerfile` + `web/nginx.conf`) hoặc PM2 static serve.
- Deploy thật lên VPS Nhân Hòa: xem [ADR-0006](../decisions/ADR-0006-deploy-vps-nhanhoa.md) và [`../architecture/infrastructure.md`](../architecture/infrastructure.md); hướng dẫn cũ (mini PC, lỗi thời một phần) tại [`../../taido/deploy/`](../../taido/deploy/).

Chưa có CI/CD tự động (trạng thái: PLANNED, xem [`../../rules/devops/README.md`](../../rules/devops/README.md)) — mọi bước trên hiện làm thủ công.
