# ADR-0004: State management — Zustand, không Redux/Context API

Date: thiết lập ban đầu dự án
Status: Accepted

## Context

Cần 1 giải pháp state toàn cục nhất quán cho cả `src/` và `web/` (2 codebase React riêng biệt).

## Decision

Dùng **Zustand** cho mọi state toàn cục ở cả 2 frontend, mỗi domain một store (`use[Domain]Store.ts`). Không dùng Redux (boilerplate nặng hơn mức cần) hay Context API (không phù hợp cho state cập nhật tần suất cao/nhiều nơi đọc).

## Alternatives Considered

- Redux/Redux Toolkit — nhiều boilerplate hơn cho quy mô team/project này.
- React Context API — dễ gây re-render thừa khi state lớn, không có middleware persist sẵn như Zustand+MMKV.

## Consequences

- Store app di động cần persist phải tự nối MMKV (`src/store/storage.ts`) — không có sẵn tự động như Redux-persist.
- Không được thêm Redux/Context cho state toàn cục mới dù chỉ "tạm thời" — giữ nhất quán 1 pattern trong toàn repo.
