# Testing Workflow

Quy tắc đầy đủ: [`../../rules/testing/README.md`](../../rules/testing/README.md).

Trước khi coi một task là xong:

1. `npx tsc --noEmit` sạch ở module vừa sửa (`src/` gốc repo, `web/`, hoặc `server/`).
2. `npm test` (Jest) nếu sửa logic thuần có test (ví dụ `lunarCalendar`).
3. Với `web/`: thêm `npm run build` để chắc chắn build production không lỗi.
4. Với thư viện native mới ở app di động: build lại thật (`gradlew clean` + `npm run android`) trước khi báo "xong" — không suy đoán là chạy được.
