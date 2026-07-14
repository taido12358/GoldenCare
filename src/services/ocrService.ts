import TextRecognition from '@react-native-ml-kit/text-recognition';

/**
 * Đọc chữ trong ảnh NGAY TRÊN ĐIỆN THOẠI qua Google ML Kit — miễn phí, không giới hạn lượt,
 * không cần mạng. Dùng cho tính năng quét đơn thuốc (server chỉ nhận văn bản đã đọc được để
 * tách thuốc, không tự OCR — xem server/src/routes/prescription.ts).
 */
export async function recognizeTextFromImage(imageUri: string): Promise<string> {
  const result = await TextRecognition.recognize(imageUri);
  return result.text ?? '';
}
