# 04 — Luật UX cho chế độ Ông bà (elder)

Đây là quy tắc **bắt buộc** khi code màn hình/trang dành cho người dùng `role: elder` (55+). Không được vi phạm.

1. **1 thao tác = 1 hành động.** Việc quan trọng không bao giờ cần 2 bước.
2. **Cỡ chữ tối thiểu 18sp** ở chế độ Ông bà (chế độ thường: 14sp). App dùng `ElderText` + `getTypography` theo `user.font_size`.
3. **Nút bấm tối thiểu 56×56dp** — đủ to cho ngón tay người lớn tuổi.
4. **Tương phản màu ≥ 4.5:1** (WCAG AA).
5. **Không menu nhiều tầng** — tối đa 2 cấp điều hướng.
6. **Luôn có nút Back rõ ràng** — không phụ thuộc cử chỉ vuốt.
7. **Ngôn ngữ ấm áp** — không dùng từ kỹ thuật hay cảnh báo lạnh lùng.
8. **Không hiển thị thanh toán / dung lượng / gói cước cho Ông bà** — chỉ Con cháu thấy.

## Tham chiếu thực tế trong code

- **App:** `src/screens/home/ElderHomeScreen.tsx`, các màn `Elder*` (ElderGreetings, ElderMedicationReminder…). Tab bar tự phóng to icon/label khi `isElder`.
- **Web:** `web/src/pages/home/ElderHomePage.tsx` — nút lớn 1 chạm, chữ to, tương phản cao. **Giữ tối giản, không trang trí thừa** (không thêm hero gradient/animation rườm rà vào trang elder).

## Khi build mới cho elder

- Ưu tiên `ElderText`, biến thể `isElderMode` của component (GreetingCard, HealthStat).
- Nút to, ít lựa chọn trên một màn.
- Không badge dung lượng, không CTA nâng cấp gói.
