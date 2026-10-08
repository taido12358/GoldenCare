/**
 * Câu hỏi–đáp sức khỏe cơ bản — SOẠN SẴN, chung chung, KHÔNG chẩn đoán, KHÔNG nêu liều thuốc (ADR-0010, giai đoạn 3B).
 * ⚠ CHƯA có bác sĩ/dược sĩ duyệt → mặc định TẮT (ASSISTANT_HEALTH_FAQ=1 mới bật). Khi tắt, trợ lý chuyển câu hỏi sức khỏe cho
 * con cháu/bác sĩ thay vì tự trả lời. Lớp an toàn (safety.ts) và các câu hỏi về DỮ LIỆU CỦA CHÍNH HỌ (lịch, giờ uống thuốc…) luôn bật.
 * `keywords` viết trên văn bản đã chuẩn hoá (không dấu, chữ thường). Mọi câu trả lời được máy chủ nối thêm DISCLAIMER.
 */
export interface FaqEntry { id: string; keywords: string[]; answer: string }

export const DISCLAIMER = 'Đây chỉ là thông tin để ông bà tham khảo, không thay thế lời khuyên của bác sĩ ạ.'

export const FAQ: FaqEntry[] = [
  {
    id: 'quen-uong-thuoc',
    keywords: ['quen uong thuoc', 'lo uong thuoc', 'quen thuoc', 'bo lo lieu', 'lo mat lieu'],
    answer: 'Nếu ông bà nhớ ra sớm thì có thể uống ngay khi nhớ. Nếu đã gần đến giờ uống liều tiếp theo thì bỏ qua liều đã quên, tuyệt đối không uống gấp đôi. Mỗi loại thuốc có thể khác nhau, ông bà hỏi bác sĩ hoặc dược sĩ để chắc chắn ạ.',
  },
  {
    id: 'uong-thuoc-truoc-sau-an',
    keywords: ['uong thuoc truoc an', 'uong thuoc sau an', 'thuoc uong luc doi', 'thuoc uong khi no', 'uong thuoc luc nao trong ngay'],
    answer: 'Mỗi loại thuốc có cách uống riêng, có thuốc uống trước ăn, có thuốc uống sau ăn. Ông bà làm theo hướng dẫn ghi trên đơn hoặc hộp thuốc, hoặc hỏi dược sĩ nhé.',
  },
  {
    id: 'uong-nuoc',
    keywords: ['uong nuoc', 'nen uong bao nhieu nuoc', 'uong nhieu nuoc', 'khat nuoc'],
    answer: 'Ông bà nên uống nước đều đặn trong ngày, chia thành nhiều lần nhỏ, đừng đợi khát mới uống. Nếu bác sĩ có dặn hạn chế nước, ví dụ khi có bệnh tim hoặc thận, thì ông bà làm theo lời bác sĩ ạ.',
  },
  {
    id: 'di-bo',
    keywords: ['di bo', 'tap the duc', 'van dong', 'tap duong sinh'],
    answer: 'Ông bà nên vận động nhẹ nhàng mỗi ngày, ví dụ đi bộ chậm khoảng 20 đến 30 phút, chia làm 2 hoặc 3 lần, đi giày êm và nơi bằng phẳng. Nếu thấy mệt, chóng mặt hoặc đau thì nghỉ ngay. Ông bà có bệnh tim hoặc khớp thì hỏi bác sĩ trước nhé.',
  },
  {
    id: 'mat-ngu',
    keywords: ['mat ngu', 'kho ngu', 'ngu khong duoc', 'ngu khong say', 'thuc giac'],
    answer: 'Ông bà thử đi ngủ và dậy đúng giờ mỗi ngày, tránh uống trà hoặc cà phê vào chiều tối, giữ phòng ngủ yên tĩnh và mát. Nếu mất ngủ kéo dài nhiều tuần thì ông bà nên đi khám ạ.',
  },
  {
    id: 'do-huyet-ap',
    keywords: ['do huyet ap', 'cach do huyet ap', 'do huyet ap the nao'],
    answer: 'Ông bà ngồi nghỉ khoảng 5 phút trước khi đo, ngồi dựa lưng, hai chân đặt sát sàn, tay đặt ngang tim và không nói chuyện khi đo. Tránh uống cà phê hoặc hút thuốc trong 30 phút trước khi đo ạ.',
  },
  {
    id: 'an-nhat-huyet-ap',
    keywords: ['huyet ap cao an', 'huyet ap cao nen an', 'an nhat', 'an it muoi', 'an man'],
    answer: 'Người huyết áp cao thường nên ăn nhạt: bớt muối, nước mắm, đồ muối chua và đồ chế biến sẵn, ăn nhiều rau xanh và trái cây. Ông bà làm theo chế độ ăn bác sĩ đã dặn cho riêng mình nhé.',
  },
  {
    id: 'tieu-duong-an',
    keywords: ['tieu duong an', 'tieu duong nen an', 'duong huyet cao an', 'an ngot', 'an duong'],
    answer: 'Người tiểu đường nên hạn chế đồ ngọt, nước ngọt, bánh kẹo, chia nhỏ các bữa ăn và ăn nhiều rau. Ông bà làm theo chế độ ăn bác sĩ đã dặn cho riêng mình nhé.',
  },
  {
    id: 'ho-cam-lanh',
    keywords: ['bi ho', 'ho nhieu', 'cam lanh', 'so mui', 'nghet mui', 'dau hong'],
    answer: 'Ông bà nghỉ ngơi, giữ ấm và uống nước ấm. Ông bà nên đi khám nếu sốt cao, ho kéo dài quá vài ngày, hoặc thấy mệt nhiều hơn.',
  },
  {
    id: 'chong-mat',
    keywords: ['chong mat', 'hoa mat', 'xay xam', 'choang vang'],
    answer: 'Ông bà ngồi hoặc nằm nghỉ ngay, uống chút nước và đứng dậy thật từ từ. Nếu chóng mặt kéo dài, hay tái đi tái lại, hoặc kèm nói khó, yếu tay chân, đau ngực thì gọi 115 hoặc gọi con cháu ngay ạ.',
  },
  {
    id: 'phong-te-nga',
    keywords: ['phong te nga', 'tranh te nga', 'de nga', 'hay nga', 'so nga'],
    answer: 'Để tránh té ngã, ông bà giữ sàn nhà khô ráo, đủ ánh sáng, đi dép chống trượt, đứng dậy từ từ và có tay vịn ở nhà tắm. Ông bà nhờ con cháu giúp sắp xếp lại đồ đạc cho gọn nhé.',
  },
]

/** Câu FAQ khớp nhất (điểm = tổng độ dài các từ khoá xuất hiện), hoặc null. */
export function matchFaq(normalized: string): FaqEntry | null {
  let best: { entry: FaqEntry; score: number } | null = null
  for (const entry of FAQ) {
    let score = 0
    for (const k of entry.keywords) if (normalized.includes(k)) score += k.length
    if (score > 0 && (!best || score > best.score)) best = { entry, score }
  }
  return best?.entry ?? null
}
