# Project Index — Golden Memories

Tài liệu này được đọc tự động bởi Claude Code mỗi khi làm việc trong project.
File này **chỉ chứa đường dẫn** — không chứa rules dài, architecture, progress hay task detail.
Đọc theo thứ tự khuyến nghị tại [`rules/ai-agent/context-management.md`](rules/ai-agent/context-management.md).

---

## Project

Tổng quan dự án (vai trò người dùng, 4 tính năng cốt lõi):
→ [docs/project/overview.md](docs/project/overview.md)

Business rules bắt buộc (Âm lịch, gia đình, ảnh, widget, thanh toán):
→ [docs/project/requirements.md](docs/project/requirements.md)

Tài liệu SRS gốc (đặc tả yêu cầu chi tiết):
→ [taido/doc/SRS/SRS.md](taido/doc/SRS/SRS.md)

Kế hoạch nâng cấp UI/UX lên tầm cao mới + chức năng còn thiếu (PROPOSED):
→ [docs/project/ui-ux-upgrade-plan.md](docs/project/ui-ux-upgrade-plan.md)

---

## Rules

Rules index:
→ [rules/README.md](rules/README.md)

Architecture rules (ranh giới 2 frontend, dependency):
→ [rules/architecture/README.md](rules/architecture/README.md)

Backend rules:
→ [rules/backend/README.md](rules/backend/README.md)

Frontend di động (React Native) rules:
→ [rules/frontend-mobile/README.md](rules/frontend-mobile/README.md)

Frontend web (React+Vite) rules:
→ [rules/frontend-web/README.md](rules/frontend-web/README.md)

Database rules:
→ [rules/database/README.md](rules/database/README.md)

API rules:
→ [rules/api/README.md](rules/api/README.md)

Testing rules:
→ [rules/testing/README.md](rules/testing/README.md)

Security rules:
→ [rules/security/README.md](rules/security/README.md)

Docker rules:
→ [rules/docker/README.md](rules/docker/README.md)

DevOps rules:
→ [rules/devops/README.md](rules/devops/README.md)

AI Agent rules:
→ [rules/ai-agent/README.md](rules/ai-agent/README.md)

---

## Architecture

Architecture overview (tech stack, 4 module trong monorepo):
→ [docs/architecture/overview.md](docs/architecture/overview.md)

Module map (cấu trúc thư mục từng module):
→ [docs/architecture/module-map.md](docs/architecture/module-map.md)

Data architecture (MySQL, Âm lịch dual-storage):
→ [docs/architecture/data-architecture.md](docs/architecture/data-architecture.md)

Infrastructure architecture (deploy topology):
→ [docs/architecture/infrastructure.md](docs/architecture/infrastructure.md)

---

## Current State

Trạng thái hiện tại của project:
→ [tasks/state/current-state.md](tasks/state/current-state.md)

Phase hiện tại:
→ [tasks/state/current-phase.md](tasks/state/current-phase.md)

Blockers hiện tại:
→ [tasks/state/blockers.md](tasks/state/blockers.md)

---

## Tasks

Task index:
→ [tasks/README.md](tasks/README.md)

Task đang làm:
→ [tasks/active/current-task.md](tasks/active/current-task.md)

Backlog:
→ [tasks/backlog/README.md](tasks/backlog/README.md)

Completed tasks:
→ [tasks/completed/README.md](tasks/completed/README.md)

Blocked tasks:
→ [tasks/blocked/README.md](tasks/blocked/README.md)

---

## Progress Logs

Progress log index:
→ [logs/README.md](logs/README.md)

Development log hiện tại:
→ [logs/progress/current.md](logs/progress/current.md)

Session AI gần nhất:
→ [logs/ai-agent/latest.md](logs/ai-agent/latest.md)

Lịch sử session AI:
→ [logs/ai-agent/README.md](logs/ai-agent/README.md)

---

## Architecture Decisions

ADR index:
→ [docs/decisions/README.md](docs/decisions/README.md)

---

## Services / Modules

Registry 4 module trong monorepo (mobile app, web app, backend API, TTS server):
→ [docs/services/README.md](docs/services/README.md)

---

## API

API documentation:
→ [docs/api/README.md](docs/api/README.md)

---

## Database

Database documentation:
→ [docs/database/README.md](docs/database/README.md)

Migrations:
→ [server/migrations/](server/migrations/)

Schema + seed (Docker, dùng cho dev nhanh):
→ [db/README.md](db/README.md)

---

## Infrastructure & Deploy

Hạ tầng đã chọn: **VPS Nhân Hòa + `goldenmemories.vn`** (mini PC đã bỏ) — quyết định & topology:
→ [docs/decisions/ADR-0006-deploy-vps-nhanhoa.md](docs/decisions/ADR-0006-deploy-vps-nhanhoa.md), [docs/architecture/infrastructure.md](docs/architecture/infrastructure.md)

Thông tin server thật (IP, tài khoản, log thao tác) **không nằm trong repo** — thư mục cục bộ `server/` ngoài repo (`F:\EXE\__Project__\server`, bắt đầu từ `CLAUDE.md` rồi `STATUS.md` ở đó). Không ghi IP/mật khẩu vào repo.

Hướng dẫn deploy cũ (mini PC + Cloudflare Tunnel, **lỗi thời một phần**, chỉ tham khảo phần Docker/PM2/`.env`):
→ [taido/deploy/](taido/deploy/)

Docker rules & pointer tới các file compose/Dockerfile thật:
→ [rules/docker/README.md](rules/docker/README.md)

---

## Development Workflow

Development workflow (lệnh chạy dev, xử lý lỗi port):
→ [docs/workflow/development.md](docs/workflow/development.md)

Testing workflow:
→ [docs/workflow/testing.md](docs/workflow/testing.md)

Release workflow:
→ [docs/workflow/release.md](docs/workflow/release.md)

Incident workflow:
→ [docs/workflow/incident.md](docs/workflow/incident.md)

---

## Nguyên tắc bất biến (KHÔNG được vi phạm)

1. Hai frontend (`src/` app di động, `web/`) cùng chung nhận diện "Ấm Gia Đình" (cam đào/vàng đồng, xem [ADR-0005](docs/decisions/ADR-0005-unified-warm-brand-identity.md)) nhưng **mỗi bên giữ token file riêng** — không copy màu/component thẳng giữa 2 module.
2. Ông bà (`role: elder`) **không bao giờ** thấy thông báo thanh toán/dung lượng.
3. Không xoá ảnh người dùng khi downgrade gói — chỉ khoá upload mới.
4. Không dùng `any` trong TypeScript, không dùng class component, không hardcode màu.
5. `master` là nhánh chính: không commit thẳng vào `master`/`autodeploy` — làm trên branch tính năng, merge vào `master`; **chỉ khi chắc chắn không lỗi** mới merge `master` → `autodeploy` (tự deploy production, cần người dùng đồng ý). Xem [`rules/devops/README.md`](rules/devops/README.md).

Danh sách đầy đủ + lý do: [rules/ai-agent/change-safety.md](rules/ai-agent/change-safety.md)
