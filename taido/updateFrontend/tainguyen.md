## ✅ Đã triển khai (2026-07-02)

Đã dùng 2 ảnh bạn cung cấp (`background.png`, `khung.png`) để làm Phương án A. Ghi chú quan trọng:

- **`khung.png` có lỗi:** phần "trong suốt" ở giữa thực ra là checkerboard đã được **flatten cứng vào pixel** (alpha luôn = 255, không phải transparency thật) — nếu dùng thẳng sẽ hiện caro xám/trắng đè lên ảnh thay vì trong suốt. Đã tự động phát hiện & sửa (chuyển pixel xám/trắng dạng caro → alpha thật = 0), sau đó crop sát viền khung. **Nếu bạn xuất ảnh khung mới sau này, nhớ xuất PNG có alpha channel thật (không phải preview checkerboard đã render sẵn).**
- **`background.png` có watermark** (dấu sao nhỏ góc dưới-phải) — đã crop bỏ trước khi dùng làm texture lặp (nếu không sẽ lặp lại thành lưới chấm sao xấu).
- File cuối đã xử lý: `web/public/wood/bg-oak.jpg` (900×900, 81KB, đã nén JPEG) và `web/public/wood/frame-oak.png` (831×637, khung đã crop sát + alpha thật, ~455KB — file nặng vì cần giữ PNG cho alpha; nếu muốn nhẹ hơn có thể nén thêm bằng TinyPNG).
- Ảnh gốc bạn cung cấp đã chuyển vào `web/public/wood/source/background.png` và `web/public/wood/source/khung.png` (giữ lại để đối chiếu/xử lý lại sau nếu cần). **Lưu ý:** vì nằm trong `public/`, 2 file gốc này (~4MB tổng) sẽ bị copy nguyên vẹn vào `web/dist/wood/source/` mỗi lần build dù không có trang nào tải chúng — ngược với mục tiêu tối ưu tốc độ đã làm trước đó. Nếu không cần chúng xuất hiện trong bản build production, nên chuyển ra khỏi `public/` (vd. về lại `taido/updateFrontend/` hoặc một thư mục `design-assets/` ngoài `web/`) hoặc thêm vào `.gitignore`/loại trừ khi deploy.
- Áp dụng: nền vân gỗ (`.bg-wood` trong `web/src/styles/index.css`) cho toàn bộ khung app đã đăng nhập (`Layout.tsx`) + các màn xác thực (Login/OTP/CreateFamily/JoinFamily/ProfileSetup/PaymentResult). Khung gỗ (`.wood-frame`) cho ảnh gia đình hero ở Trang chủ Ông bà (dày 16px) và ảnh bìa mỗi thẻ Kỷ niệm ở Timeline (mỏng 9px, thẻ chuyển sang góc vuông cho hợp khung tranh).
- **Chưa xem được trực tiếp** Dashboard/Timeline thật (cần đăng nhập, máy dev chưa có MySQL) — đã build + kiểm tra CSS biên dịch đúng, nhưng chưa chụp màn hình xác nhận trực quan các trang này.

## ✅ Cập nhật (2026-07-02, đợt 2) — phủ vân gỗ toàn trang

Bạn phản hồi vân gỗ ban đầu chỉ lấp ló ở margin, chưa đủ cảm giác "cả trang web là màu gỗ" (vì sidebar + phần lớn card đều trắng đặc che gần hết). Đã tăng độ hiện diện:

- Giảm lớp phủ kem mờ trên nền gỗ (`bg-wood`) từ 86% → **32%** độ đục — vân gỗ rõ hơn nhiều ở mọi khung trang/màn xác thực.
- Thêm biến thể `.bg-wood-soft` (phủ kem 86%, nhạt hơn vì chữ nằm trực tiếp lên trên không có card che) — áp cho **sidebar + menu mobile** (trước đây trắng đặc hoàn toàn).
- Đổi màu `surface` (nền card) từ trắng thuần `#ffffff` → trắng ấm rất nhẹ `#FFFCF8` — card giờ hoà cùng tông gỗ/kem thay vì trắng lạnh tách biệt, vẫn giữ nguyên độ tương phản AAA cho chữ (gần như không đổi so với trắng thuần).
- **Không cần ảnh mới** — dùng lại đúng `bg-oak.jpg` đã có, chỉ chỉnh CSS.
- Đã build sạch (`tsc` + `vite build` không lỗi) và chụp lại màn Login xác nhận vân gỗ rõ hơn hẳn.
- **Vẫn chưa xem trực tiếp được sidebar** (nằm trong khung app cần đăng nhập, máy dev chưa có MySQL) — chỉ kiểm tra được qua code + CSS biên dịch đúng.

## Tài nguyên còn thiếu / tuỳ chọn (chưa cần gấp)

- Chưa cần thêm ảnh gì — phạm vi hiện tại (toàn bộ khung trang, sidebar, Dashboard Ông bà, Timeline) chỉ dùng 2 file đã xử lý.
- Nếu muốn mở rộng khung gỗ sang **MemoryDetailPage** (ảnh trong lightbox) hoặc **PageHeader icon**, dùng lại đúng 2 file đã có, không cần ảnh mới.
- Mục "3. Chi tiết trang trí kiểu bảng tin" (đinh ghim, băng dính) trong phần dưới **vẫn chưa làm** — nếu muốn thêm, cần ảnh/SVG mới theo mô tả bên dưới.

---

# Tài nguyên cần chuẩn bị — Skeuomorphism vân gỗ (web/)

> Ý tưởng: dùng vân gỗ nhạt làm nền/khung cho `web/`, giữ nội dung trên nền đặc (kem/trắng) theo kiểu "kính mờ". Xem đánh giá & rủi ro trong hội thoại — tài liệu này chỉ liệt kê tài nguyên hình ảnh cần có.
>
> **Khuyến nghị:** làm Phương án B (thuần CSS, không cần ảnh) trước — rẻ, nhanh, không ảnh hưởng hiệu năng. Chỉ chuyển sang Phương án A (ảnh thật) nếu thử CSS mà chưa đủ chân thực.

---

## Phương án A — Dùng ảnh texture thật

### 1. Texture nền gỗ (page background)
- **Loại gỗ:** sồi nhạt (light oak) hoặc thông sáng màu (pine) — vân mịn, ít đối lập. Tránh gỗ hương/gỗ đỏ đậm, vân xoắn rối.
- **Yêu cầu ảnh:**
  - Seamless/tileable (lặp cạnh liền mạch không lộ đường ráp) — bắt buộc, nếu không sẽ lộ pattern lặp xấu.
  - Đã desaturate nhẹ (giảm bão hòa) để không lấn nền kem `#FFF8F2` hiện tại.
  - Kích thước: 1 tile ~512×512px hoặc 1024×1024px là đủ (không cần ảnh lớn — CSS sẽ lặp lại qua `background-repeat`).
  - Định dạng: **WebP** (nhẹ hơn JPEG/PNG ~30%), có bản dự phòng JPEG nếu cần.
  - Dung lượng mục tiêu: **dưới 80–100KB/tile** sau nén.
- **Nguồn gợi ý (tự tải, cần kiểm tra license thương mại):** kho ảnh miễn phí bản quyền thương mại (CC0) như Unsplash/Pexels/Pixabay (tìm "seamless light oak wood texture"), hoặc chụp/scan một tấm gỗ thật rồi tự làm seamless bằng Photoshop/GIMP (offset filter + healing brush).
- **Lưu ý pháp lý:** vì đây là sản phẩm thương mại, ảnh phải có license cho phép dùng thương mại (CC0, hoặc mua license Shutterstock/Adobe Stock). Không dùng ảnh tìm được qua Google Images không rõ nguồn.

### 2. Khung gỗ cho ảnh (Timeline cards, Avatar, PageHeader icon)
- Có 2 kiểu:
  - **(a) Border-image 9-slice:** 1 ảnh khung gỗ hình chữ nhật rỗng giữa (như khung tranh thật), dùng CSS `border-image`. Cần ảnh PNG nền trong suốt, độ phân giải đủ để chia 9 vùng không vỡ nét (khuyến nghị 300×300px trở lên, viền dày ~40–60px mỗi cạnh).
  - **(b) Texture khung phẳng:** 1 texture gỗ nhỏ (có thể dùng chung tile ở mục 1) phủ lên khung bo góc CSS có sẵn (`rounded-4xl` của `Card`), không cần ảnh riêng — **nhẹ hơn, khuyến nghị dùng cách này**.

### 3. (Tuỳ chọn) Chi tiết trang trí kiểu "bảng tin"
Nếu muốn cảm giác "bảng tin treo tường" như bạn mô tả — cần thêm (không bắt buộc):
- Icon đinh ghim (pushpin) — SVG nhỏ, 1-2 màu (đồng/gỗ), dùng làm điểm neo góc ảnh Timeline.
- Icon băng dính giấy (washi tape) — SVG hoặc PNG trong suốt, dán chéo góc ảnh.
- Những chi tiết này nên là **SVG vector** (không phải ảnh raster) để nhẹ và sắc nét ở mọi độ phân giải — có thể tự vẽ trong Figma/Illustrator hoặc dùng icon set có sẵn (Phosphor Icons, Heroicons — kiểm tra license).

---

## Phương án B — Thuần CSS/SVG, KHÔNG cần chuẩn bị ảnh (khuyến nghị làm trước)

Không cần tài nguyên hình ảnh nào. Giả lập vân gỗ bằng:
- Nhiều lớp `repeating-linear-gradient` màu nâu/be lệch tông (2–4 sắc kem/nâu nhạt từ bảng màu hiện có) chồng lên nhau tạo vệt vân.
- Một lớp `noise` nhẹ (SVG `<feTurbulence>` filter, generate ngay trong code, không cần file ảnh) để phá vỡ tính đều đặn của gradient, giả lập thớ gỗ tự nhiên.
- Khung ảnh gỗ giả lập bằng `border` màu nâu + `box-shadow` inset tạo chiều sâu (đã có sẵn hệ thống `shadow-*` trong `tailwind.config.ts`, chỉ cần thêm 1-2 token màu nâu gỗ).

**Nếu chọn phương án này, không cần bạn chuẩn bị gì cả** — tôi có thể code trực tiếp và cho bạn xem thử trước khi quyết định có cần nâng cấp lên ảnh thật (Phương án A) hay không.

---

## Việc cần bạn quyết định trước khi bắt tay code

1. Chọn Phương án A (cần ảnh) hay B (thuần CSS) để làm thử trước.
2. Nếu chọn A: bạn tự tìm/mua ảnh theo tiêu chí ở trên, hay muốn tôi gợi ý cụ thể hơn về từ khoá tìm kiếm?
3. Phạm vi áp dụng: toàn site hay thử nghiệm ở 1 trang trước (đề xuất: Timeline, vì đây là trang "album ảnh" hợp ngữ cảnh nhất)?
