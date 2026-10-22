# Module: Web app (`web/`)

**Responsibility:** frontend đầy đủ tính năng song song app di động, nhận diện màu "Ấm Gia Đình" riêng biệt.

**Owned Data:** không sở hữu DB riêng — gọi `server/` như app di động.

**API:** gọi `server/` qua `/v1` (axios, `web/src/services/`).

**Dependencies:** `server/`. Không phụ thuộc `src/`.

**Scaling:** N/A — client SPA, serve qua nginx (`web/Dockerfile` + `web/nginx.conf`) sau build Vite.

**Failure Modes:** tương tự app di động; đã fix 1 bug layout Chromium (CSS Grid `auto-rows-fr` + `border-image` + div lồng nhau) — xem lịch sử tại [`../../logs/ai-agent/`](../../logs/ai-agent/README.md) nếu tái phát.

**Security:** tương tự app di động; hỗ trợ thêm đăng nhập Google (Google Identity Services) + OTP qua email (Brevo). Web Push notification qua VAPID. Xem [`../../docs/architecture/SECURITY.md`](../architecture/SECURITY.md).

**Observability:** chưa xác nhận có analytics/error tracking riêng — kiểm tra trước khi khẳng định.

Chi tiết chức năng: [`../../taido/ChucNang.md`](../../taido/ChucNang.md). Rules: [`../../rules/frontend-web/README.md`](../../rules/frontend-web/README.md).
