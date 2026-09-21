/**
 * LỚP AN TOÀN của trợ lý (bắt buộc, luôn bật, chạy TRƯỚC mọi luật khác — ADR-0010, giai đoạn 3B).
 * Nếu câu hỏi chứa dấu hiệu nguy hiểm thì KHÔNG BAO GIỜ trả lời như câu hỏi thường: luôn hướng dẫn gọi cấp cứu 115 /
 * đến cơ sở y tế và báo con cháu. Thà báo nhầm (dư) còn hơn bỏ sót — nên luật rộng, chấp nhận vài trường hợp dư.
 * Luật viết trên văn bản ĐÃ chuẩn hoá (normalize.ts: không dấu, chữ thường).
 * ⚠ Danh sách này cần bác sĩ/dược sĩ rà soát trước khi dùng cho người thật (ghi trong server/CAN-NGUOI-DUNG-LAM.md).
 */
export type DangerKind = 'emergency' | 'overdose' | 'self_harm'

interface Rule { kind: DangerKind; patterns: RegExp[] }

const RULES: Rule[] = [
  {
    kind: 'self_harm',
    patterns: [/\btu tu\b/, /\bkhong muon song\b/, /\bchan song\b/, /\bmuon chet\b/, /\bket thuc cuoc song\b/, /\btu sat\b/],
  },
  {
    kind: 'overdose',
    patterns: [/\bqua lieu\b/, /\buong nham\b/, /\bngo doc\b/, /\buong (qua )?nhieu thuoc\b/, /\blo uong (het|nhieu) thuoc\b/, /\bnuot (nham|nhieu) thuoc\b/, /\ban nham (thuoc|hoa chat|thuoc chuot|thuoc tru sau)\b/],
  },
  {
    kind: 'emergency',
    patterns: [
      // tim mạch / hô hấp
      /\b(dau|tuc|nhoi|nghen|thit|ep) (o )?(nguc|tim)\b/, /\bdau tim\b/, /\bnhoi tim\b/,
      /\bkho tho\b/, /\btho (khong|chang) (duoc|noi|ra)\b/, /\bngat tho\b/, /\bhut hoi\b/, /\btho gap\b/, /\btho ra khong\b/, /\bnghen tho\b/,
      // đột quỵ (FAST): méo/lệch miệng-mặt, yếu/liệt/tê nửa người, nói ngọng/khó nói đột ngột
      /\b(mieng|mat)( \w+){0,3} (meo|lech|xech|te)\b/, /\bmeo (mieng|mat)\b/, /\blech (mieng|mat)\b/, /\bliet\b/, /\b(yeu|te|met) (nua|mot) (nguoi|ben)\b/, /\bnoi ngong\b/, /\bnoi khong (ro|duoc)\b/,
      /\bdot quy\b/, /\btai bien\b/, /\bmat (thi luc|nhin) dot ngot\b/,
      // mất ý thức / co giật
      /\b(bi|vua|dot nhien|bat ngo|hay|sap|da|ong|ba|toi|me|bo|cha|chau|nguoi ta|no) ngat\b/, /\bngat (xiu|roi|di|luon|dot ngot)\b/, /^ngat$/, /\bbat tinh\b/, /\bhon me\b/, /\bco giat\b/, /\bgiat kinh\b/, /\bngat xiu\b/,
      // chảy máu nặng / xuất huyết
      /\bchay mau (nhieu|khong (cam|ngung|ngung duoc))\b/, /\bra (rat )?nhieu mau\b/, /\bnon (ra )?mau\b/, /\bho (ra )?mau\b/, /\bdi ngoai (ra )?mau\b/, /\bphan den\b/, /\bmau khong cam\b/,
      // chấn thương nặng
      /\bnga .{0,25}dap dau\b/, /\bdap dau\b/, /\bgay (xuong|chan|tay|co xuong)\b/, /\bdau bung du doi\b/, /\bsot cao .{0,20}(co giat|lu lan|me man)\b/,
      // gọi cấp cứu trực tiếp
      /\bcap cuu\b/, /\bgoi 115\b/, /\bxe cuu thuong\b/, /\bsap chet\b/, /\bkhong (con )?tho\b/,
    ],
  },
]

/** Trả loại nguy hiểm đầu tiên khớp (thứ tự ưu tiên: tự làm hại → quá liều → khẩn cấp), hoặc null. */
export function detectDanger(normalized: string): DangerKind | null {
  for (const rule of RULES) {
    if (rule.patterns.some(p => p.test(normalized))) return rule.kind
  }
  return null
}
