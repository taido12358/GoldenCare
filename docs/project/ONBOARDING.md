# Developer Onboarding

Hướng dẫn setup môi trường dev từ đầu.

## Yêu cầu hệ thống

- Node.js 20.x (xem `.nvmrc`)
- MySQL 8.0+
- Git
- VSCode (khuyến nghị)

## Bước 1: Clone repo

```bash
git clone <repo-url>
cd GoldenCare
```

## Bước 2: Setup environment

```bash
# Copy env template
cp .env.example server/.env
# Điền các giá trị cần thiết (DB, JWT secret, etc.)
```

## Bước 3: Cài dependencies

```bash
cd server && npm install
cd ../web && npm install
cd ../src && npm install  # Mobile app
```

## Bước 4: Setup database

```bash
# Tạo database MySQL
mysql -u root -p -e "CREATE DATABASE goldencare CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# Chạy migrations
cd server && npx ts-node src/scripts/migrate.ts

# Seed data mẫu
npx ts-node src/scripts/seed.ts
```

## Bước 5: Chạy dev

```bash
# Terminal 1: Backend
cd server && npm run dev

# Terminal 2: Web frontend
cd web && npm run dev
```

Web: http://localhost:5173
API: http://localhost:3000

## Tài nguyên

- Architecture: [docs/architecture/overview.md](../architecture/overview.md)
- Rules: [rules/README.md](../../rules/README.md)
- API docs: [docs/api/README.md](../api/README.md)
