# State Management — Zustand (App di động)

- Mỗi store một file, đặt tên `use[Domain]Store.ts` (`useAuthStore.ts`, `useFamilyStore.ts`, `useHealthStore.ts`, `useWidgetStore.ts`).
- Actions đặt **trong** store — không viết logic phức tạp trong component.
- **Không dùng Redux hay Context API** — project dùng Zustand nhất quán cho toàn bộ state toàn cục.
- Store cần sống sót qua restart app (`useAuthStore`, `useFamilyStore`) phải persist qua MMKV (`src/store/storage.ts`) kèm cờ `hasHydrated`.
