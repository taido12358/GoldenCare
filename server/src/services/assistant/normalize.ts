/**
 * Chuẩn hoá câu hỏi tiếng Việt để so khớp luật: chữ thường, bỏ dấu (đ → d), gộp dấu câu/khoảng trắng.
 * Người lớn tuổi hay gõ không dấu hoặc nói qua nhận dạng giọng nói (có/không dấu tuỳ máy) nên mọi luật ở
 * safety.ts / intents.ts đều viết trên dạng đã chuẩn hoá này.
 */
export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')      // bỏ dấu thanh và dấu mũ
    .replace(/đ/g, 'd').replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')          // dấu câu/ký tự lạ → khoảng trắng
    .replace(/\s+/g, ' ')
    .trim()
}
