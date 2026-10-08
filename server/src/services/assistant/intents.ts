/**
 * Nhận diện ý định bằng LUẬT (không AI/LLM) trên văn bản đã chuẩn hoá — ADR-0010, giai đoạn 3B.
 * Thứ tự quan trọng: ý cụ thể trước ý chung. Lưu ý: "còn" và "con" đều thành "con" sau khi bỏ dấu.
 */
export type IntentName =
  | 'greeting' | 'thanks' | 'lunar_today' | 'schedule' | 'medication_remaining' | 'medication_advice'
  | 'medication_next' | 'water' | 'call_family' | 'unknown'

const RULES: Array<[IntentName, RegExp[]]> = [
  // "còn mấy viên / sắp hết thuốc" (dữ liệu của chính họ) — TRƯỚC medication_advice vì cùng có "mấy viên"
  ['medication_remaining', [/\b(con|het) (may|bao nhieu) (vien|thuoc)\b/, /\bsap het thuoc\b/, /\bhet thuoc chua\b/, /\bthuoc con (bao nhieu|may)\b/]],
  // Xin lời khuyên về liều/uống chung/ngừng thuốc: TỪ CHỐI, chuyển bác sĩ/dược sĩ — trợ lý không bao giờ tư vấn liều
  ['medication_advice', [
    /\blieu (luong|dung|bao nhieu|may|toi da|an toan)\b/, /\b(uong|dung) (may|bao nhieu) vien\b/, /\buong gap doi\b/, /\buong chung\b/, /\buong cung\b/, /\bdoi thuoc\b/,
    /\b(bo|ngung|tang|giam|ngat) thuoc\b/, /\bthuoc (nay|do|kia) (co )?(tot|hai|doc|nguy hiem)\b/, /\btac dung phu\b/, /\btuong tac\b/, /\bthay thuoc\b/,
  ]],
  ['medication_next', [
    /\b(gio|khi nao|luc nao|bao gio)( \w+){0,2} (uong|dung) thuoc\b/, /\blieu (thuoc )?(ke tiep|tiep theo|hom nay|tiep)\b/, /\buong thuoc (gi|chua|khi nao|luc nao)\b/, /\bthuoc (nao|gi) (hom nay|bay gio|tiep theo|tiep)\b/,
    /\bden gio uong thuoc\b/, /\bthuoc hom nay\b/, /\bnhac (toi |ba |ong )?uong thuoc\b/, /\bthuoc cua (toi|ba|ong)\b/,
  ]],
  ['water', [/\b(da )?uong (bao nhieu|may) (ly|coc|nuoc)\b/, /\bhom nay (da )?uong nuoc\b/, /\bluong nuoc\b/]],
  ['lunar_today', [/\bam lich\b/, /\bngay am\b/, /\bmung may am\b/, /\bhom nay .{0,15}(ngay|mung) (bao nhieu|may) am\b/, /\bam hom nay\b/]],
  ['schedule', [
    /\blich (hom nay|ngay mai|tuan|su kien|cua (toi|ba|ong|gia dinh))\b/, /\b(hom nay|ngay mai|tuan nay|sap toi) co (viec|su kien|gi|lich)\b/,
    /\bsu kien (sap toi|hom nay|ngay mai)\b/, /\bco (dam gio|gio ky|sinh nhat|le) (nao|gi|khong)\b/, /\bco (gio|le|sinh nhat)( \w+)? (nao|gi|khong)\b/, /\bngay gio (sap toi|nao)\b/,
  ]],
  ['call_family', [/\bgoi (cho )?(con|chau|con chau|nguoi nha|ba|me|bo|cha|anh|chi)\b/, /\b(muon|nho|giup) goi\b/, /\bso dien thoai (cua )?(con|chau|nguoi nha)\b/, /\bnhac (con|chau) goi\b/]],
  ['thanks', [/\bcam on\b/, /\bthanks?\b/, /\bcam ta\b/]],
  ['greeting', [/^(xin )?chao\b/, /^alo\b/, /^(e|em|con|chau) oi\b/, /^hello\b/, /^hi\b/, /^oi\b/]],
]

export function classify(normalized: string): IntentName {
  for (const [name, patterns] of RULES) {
    if (patterns.some(p => p.test(normalized))) return name
  }
  return 'unknown'
}
