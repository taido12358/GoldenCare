Thay đổi so với bản trước:
- Xoá server/src/services/visionService.ts và mục GOOGLE_VISION_API_KEY trong .env.example — server không còn gọi Google Cloud Vision nữa.
- POST /v1/health/prescriptions/scan giờ nhận sẵn raw_text từ app (thay vì tự OCR) rồi chỉ lo phần tách thuốc.
- Thêm src/services/ocrService.ts — gọi @react-native-ml-kit/text-recognition để đọc chữ trực tiếp trên máy, không cần mạng.
- PrescriptionScanScreen.tsx: đọc chữ (ML Kit) và upload ảnh lưu trữ chạy song song, sau đó gửi raw_text lên server để tách thuốc.
- Đã npm install @react-native-ml-kit/text-recognition — package đã có trong package.json và npx tsc --noEmit sạch cả app lẫn server.

Việc bạn cần làm trước khi chạy thử: đây là thư viện native nên phải build lại app (mình không build được từ môi trường này):
cd android && gradlew clean && cd ..
npm run android
(iOS: cd ios && pod install && cd .. rồi npm run ios)

Lưu ý: OCR miễn phí trên máy (ML Kit) đọc chữ in tốt, nhưng chữ viết tay của bác sĩ vẫn là thách thức chung cho mọi OCR — vì vậy bước xem lại/sửa ở PrescriptionReviewScreen càng quan trọng, không có gì tự động lưu thẳng.