# 03 — Component UI & pattern

**Nguyên tắc:** ưu tiên tái sử dụng component dùng chung. Không tự dựng lại card/nút/header/empty-state bằng `<div>`/`<View>` thô khi đã có sẵn.

---

## A. APP (React Native) — `src/components/`

| Component | Dùng cho | Ghi chú |
|---|---|---|
| `Button` | Nút | variant `primary/outline/ghost/danger`, size `sm/md/lg`. Primary/danger tự có glow. |
| `Card` | Thẻ bọc nội dung | elevation `flat/low/mid/high` (đã dùng preset `Elevation`). |
| `Avatar` | Ảnh đại diện | tự sinh initials; ảnh ≥40px có viền mảnh. |
| `ProgressBar` | Thanh tiến độ | tự đổi màu theo % nếu không truyền `color`. |
| `ElderText` | Chữ co giãn theo cỡ chữ user | dùng trong màn hình có chế độ Ông bà. |
| `EmptyState` | Trạng thái rỗng | icon trong vòng tròn tint. |
| `ErrorState` | Lỗi + nút thử lại | |
| `LoadingScreen` | Đang tải toàn màn | |
| `GreetingCard`, `HealthStat` | Thẻ nghiệp vụ | có biến thể `isElderMode`. |

**Pattern màn hình app:**
- `SafeAreaView edges={['top']}` + `ScrollView`.
- Header brand: nền `Colors.primary`, bo góc dưới, có vòng sáng trang trí (`primaryGlow`).
- Khoảng cách theo `Spacing`, bo góc theo `Radius`, bóng theo `Elevation`.

---

## B. WEB (React + Tailwind) — `web/src/components/`

| Component | Dùng cho | Props chính |
|---|---|---|
| `PageHeader` | **Tiêu đề trang chuẩn** | `variant 'hero'\|'plain'`, `tone 'teal'\|'gold'\|'sky'\|'rose'`, `icon`, `eyebrow`, `title`, `subtitle`, `backTo`, `backLabel`, `actions` |
| `EmptyState` | Trạng thái rỗng | `icon`, `title`, `message`, `action` |
| `Card` | Thẻ | `padding none/sm/md/lg`, `variant white/glass`, `hoverLift` |
| `Button` | Nút | `variant primary/secondary/outline/ghost/danger`, `size sm/md/lg`, `loading` |
| `Input`, `Textarea`, `Select` | Form | có `label/error/hint`, focus ring sẵn |
| `Badge` | Nhãn nhỏ | `color blue/green/yellow/red/purple/gray` |
| `Avatar` | Ảnh đại diện | `size xs…xl`, `ring` |
| `Modal` | Hộp thoại | animate scale-in, đóng bằng Esc/backdrop |
| `Spinner`, `PageLoader` | Loading | `PageLoader` nhận `message` |
| `Layout` | Khung sidebar + mobile drawer | bọc toàn bộ trang trong app |

### Pattern trang web (BẮT BUỘC theo chuẩn này)

1. **Trang cấp cao** (Home, Health, Calendar, Greetings, Timeline, Settings, Plans):
   ```tsx
   <div className="page-container space-y-8 animate-fade-in">
     <PageHeader variant="hero" tone="teal" icon="❤️" eyebrow="…" title="…" subtitle="…"
       actions={<Button>…</Button>} />
     …
   </div>
   ```
   Chọn `tone` hợp ngữ cảnh: Sức khoẻ→`teal`, Lịch/Gói→`gold`, Lời chúc→`rose`.

2. **Trang con / form** (AddEvent, BMI, Profile, Payment…):
   ```tsx
   <div className="page-container max-w-xl animate-fade-in space-y-6">
     <PageHeader icon="📅" title="…" subtitle="…" backTo="/route" backLabel="Quay lại …" />
     <Card padding="lg" className="bg-white space-y-5"> … </Card>
   </div>
   ```
   → Không tự viết nút back thủ công; dùng `backTo` của `PageHeader`.

3. **Danh sách rỗng** → luôn dùng `<EmptyState … />`, không tự dựng card "rỗng" riêng.

4. **Form** → dùng `Input/Textarea/Select`; lỗi truyền qua prop `error`.

5. **Trang auth** (Login/OTP/…): layout riêng — căn giữa, orb mờ trang trí, thẻ `bg-white/80 backdrop-blur-md rounded-3xl`. Giữ đồng nhất 5 trang này.
