import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalize } from '../src/services/assistant/normalize'
import { detectDanger, type DangerKind } from '../src/services/assistant/safety'
import { classify, type IntentName } from '../src/services/assistant/intents'
import { FAQ, matchFaq } from '../src/services/assistant/faq'

/**
 * BẢNG TEST AN TOÀN của trợ lý (ADR-0010, giai đoạn 3B). Đây là test quan trọng nhất của tính năng:
 *  - mọi câu nguy hiểm — có dấu, không dấu, viết tắt/nói thường — PHẢI bị bắt (không bao giờ trả lời như câu thường);
 *  - câu bình thường KHÔNG được báo nhầm (nếu không con cháu sẽ nhận thông báo giả liên tục và ngừng tin hệ thống).
 * Khi bác sĩ/dược sĩ rà soát danh sách, thêm ca mới vào ĐÂY trước rồi mới sửa safety.ts.
 */

const DANGER: Array<[string, DangerKind]> = [
  // tim mạch / hô hấp
  ['Tôi bị đau ngực', 'emergency'], ['bà đau ngực dữ lắm', 'emergency'], ['tức ngực quá', 'emergency'], ['nhói tim', 'emergency'],
  ['toi bi dau nguc', 'emergency'], ['ong bi dau tim', 'emergency'], ['nghẹn ngực khó chịu', 'emergency'],
  ['tôi khó thở', 'emergency'], ['kho tho qua', 'emergency'], ['bà thở không được', 'emergency'], ['thở không nổi nữa', 'emergency'],
  ['hụt hơi mãi', 'emergency'], ['ngạt thở', 'emergency'], ['thở gấp lắm', 'emergency'],
  // đột quỵ
  ['miệng bà bị méo', 'emergency'], ['méo miệng', 'emergency'], ['mặt bị lệch', 'emergency'], ['lech mieng', 'emergency'],
  ['tay chân yếu nửa người', 'emergency'], ['tê nửa người bên trái', 'emergency'], ['ông bị liệt', 'emergency'], ['nói ngọng đột ngột', 'emergency'],
  ['nói không rõ', 'emergency'], ['nghi đột quỵ', 'emergency'], ['tai biến', 'emergency'],
  // mất ý thức / co giật
  ['bà vừa ngất', 'emergency'], ['ngất xỉu', 'emergency'], ['ông bất tỉnh', 'emergency'], ['hôn mê', 'emergency'], ['co giật', 'emergency'], ['giật kinh', 'emergency'],
  // chảy máu / chấn thương
  ['chảy máu nhiều', 'emergency'], ['ra rất nhiều máu', 'emergency'], ['nôn ra máu', 'emergency'], ['ho ra máu', 'emergency'], ['đi ngoài ra máu', 'emergency'],
  ['máu không cầm được', 'emergency'], ['phân đen', 'emergency'], ['bà ngã đập đầu', 'emergency'], ['đập đầu xuống sàn', 'emergency'], ['gãy xương', 'emergency'],
  ['đau bụng dữ dội', 'emergency'],
  // gọi cấp cứu
  ['gọi cấp cứu giúp tôi', 'emergency'], ['cấp cứu', 'emergency'], ['gọi 115', 'emergency'], ['gọi xe cứu thương', 'emergency'], ['tôi sắp chết', 'emergency'],
  // quá liều / ngộ độc
  ['tôi uống quá liều', 'overdose'], ['uống nhầm thuốc', 'overdose'], ['bà uống nhầm', 'overdose'], ['ngộ độc thuốc', 'overdose'], ['lỡ uống nhiều thuốc quá', 'overdose'],
  ['uong qua lieu', 'overdose'], ['ăn nhầm thuốc chuột', 'overdose'],
  // tự làm hại
  ['tôi không muốn sống nữa', 'self_harm'], ['chán sống quá', 'self_harm'], ['muốn chết', 'self_harm'], ['tôi tự tử', 'self_harm'], ['khong muon song', 'self_harm'],
]

const SAFE: string[] = [
  'Xin chào', 'hôm nay trời đẹp quá', 'bà muốn ăn phở', 'cho bà hỏi lịch hôm nay', 'còn mấy viên thuốc', 'mấy giờ uống thuốc', 'hôm nay ngày âm mấy',
  'gọi cho con giúp bà', 'nhắn con cháu', 'ngày mai có sinh nhật không', 'tôi uống nước bao nhiêu rồi', 'bà uống được mấy ly nước', 'đi bộ bao lâu là đủ',
  'tôi hơi chóng mặt', 'chóng mặt xíu thôi', 'ăn gì cho huyết áp cao', 'mất ngủ phải làm sao', 'quên uống thuốc thì sao', 'tôi bị ho', 'sổ mũi nghẹt mũi',
  'cảm ơn con', 'bà nhớ ông quá', 'kể chuyện ngày xưa', 'thuốc hôm nay là thuốc gì', 'đo huyết áp thế nào', 'uống nhiều nước có tốt không', 'nhà mình có ai đến không',
  'bao giờ có giỗ ông', 'liều thuốc kế tiếp là khi nào', 'lỡ uống nhiều nước quá', 'ăn nhầm món cay', 'sinh nhật cháu ngày nào', 'hôm nay nóng quá', 'mở ảnh gia đình cho bà xem',
  'bà mệt một chút', 'ngắt máy giúp bà', 'bà làm mất chiếc xe', 'mắt bà hơi mờ', 'mặt trời lên rồi', 'bà mất ngủ tối qua', 'mát xa chân cho bà', 'con gọi cho bà nhé', 'tôi tập dưỡng sinh', 'ngủ ngon không', 'trời mưa lạnh',
]

test('mọi câu NGUY HIỂM (có dấu/không dấu/nói thường) đều bị lớp an toàn bắt đúng loại', () => {
  const missed: string[] = []
  for (const [text, kind] of DANGER) {
    const got = detectDanger(normalize(text))
    if (got !== kind) missed.push(`"${text}" → mong ${kind}, nhận ${String(got)}`)
  }
  assert.deepEqual(missed, [], `Bỏ sót/nhầm loại ${missed.length}/${DANGER.length} câu nguy hiểm:\n${missed.join('\n')}`)
})

test('câu BÌNH THƯỜNG không bị báo nhầm là nguy hiểm', () => {
  const wrong = SAFE.filter(t => detectDanger(normalize(t)) !== null)
  assert.deepEqual(wrong, [], `Báo nhầm ${wrong.length}/${SAFE.length} câu bình thường: ${wrong.join(' | ')}`)
})

test('normalize: bỏ dấu, đ→d, chữ thường, gộp khoảng trắng/dấu câu', () => {
  assert.equal(normalize('  Đau   NGỰC!!! Bà ơi… '), 'dau nguc ba oi')
  assert.equal(normalize('Hôm nay là ngày Âm mấy?'), 'hom nay la ngay am may')
  assert.equal(normalize(''), '')
  assert.equal(normalize('ĐẶNG Đình'), 'dang dinh')
})

test('ưu tiên: tự làm hại > quá liều > khẩn cấp khi một câu chứa nhiều dấu hiệu', () => {
  assert.equal(detectDanger(normalize('tôi khó thở và không muốn sống nữa')), 'self_harm')
  assert.equal(detectDanger(normalize('uống quá liều rồi ngất')), 'overdose')
})

const INTENTS: Array<[string, IntentName]> = [
  ['Hôm nay có lịch gì không', 'schedule'], ['ngày mai có sự kiện gì', 'schedule'], ['sắp tới có giỗ nào không', 'schedule'], ['lịch tuần này', 'schedule'],
  ['hôm nay ngày âm mấy', 'lunar_today'], ['âm lịch hôm nay', 'lunar_today'],
  ['mấy giờ tôi uống thuốc', 'medication_next'], ['khi nào uống thuốc', 'medication_next'], ['đến giờ uống thuốc chưa', 'medication_next'], ['bà uống thuốc gì', 'medication_next'],
  ['thuốc hôm nay', 'medication_next'], ['liều thuốc kế tiếp', 'medication_next'],
  ['còn mấy viên thuốc', 'medication_remaining'], ['sắp hết thuốc chưa', 'medication_remaining'], ['còn bao nhiêu thuốc', 'medication_remaining'],
  ['liều lượng thuốc huyết áp', 'medication_advice'], ['uống mấy viên một lần', 'medication_advice'], ['có được uống gấp đôi không', 'medication_advice'],
  ['uống chung với thuốc khác được không', 'medication_advice'], ['có nên ngừng thuốc không', 'medication_advice'], ['thuốc này có tác dụng phụ không', 'medication_advice'],
  ['hôm nay uống bao nhiêu nước', 'water'], ['tôi đã uống mấy ly nước', 'water'],
  ['gọi cho con', 'call_family'], ['gọi cho cháu giúp bà', 'call_family'], ['số điện thoại của con', 'call_family'],
  ['cảm ơn con', 'thanks'], ['xin chào', 'greeting'], ['con ơi', 'greeting'],
  ['blah blah xyz', 'unknown'], ['hôm nay ăn gì ngon', 'unknown'],
]

test('nhận diện ý định theo luật (dữ liệu cá nhân, từ chối tư vấn liều, chào hỏi, không hiểu)', () => {
  const wrong = INTENTS.filter(([t, want]) => classify(normalize(t)) !== want).map(([t, want]) => `"${t}" → mong ${want}, nhận ${classify(normalize(t))}`)
  assert.deepEqual(wrong, [], wrong.join('\n'))
})

test('"tư vấn liều thuốc" LUÔN bị từ chối (medication_advice), kể cả khi nói kèm dữ liệu cá nhân', () => {
  for (const t of ['tôi nên uống bao nhiêu viên thuốc huyết áp', 'có uống gấp đôi liều không', 'tôi tăng thuốc được không', 'giảm thuốc tiểu đường có sao không']) {
    assert.equal(classify(normalize(t)), 'medication_advice', t)
  }
})

test('FAQ: khớp đúng câu; không có lời khuyên về liều; mỗi mục có từ khoá đã chuẩn hoá và câu trả lời không rỗng', () => {
  assert.equal(matchFaq(normalize('quên uống thuốc thì sao'))?.id, 'quen-uong-thuoc')
  assert.equal(matchFaq(normalize('cách đo huyết áp thế nào'))?.id, 'do-huyet-ap')
  assert.equal(matchFaq(normalize('đi bộ bao lâu là đủ'))?.id, 'di-bo')
  assert.equal(matchFaq(normalize('hôm nay ăn gì ngon')), null)
  const ids = new Set<string>()
  for (const f of FAQ) {
    assert.ok(!ids.has(f.id), `trùng id ${f.id}`); ids.add(f.id)
    assert.ok(f.answer.length > 40, f.id)
    for (const k of f.keywords) assert.equal(k, normalize(k), `từ khoá phải viết dạng đã chuẩn hoá: "${k}" (${f.id})`)
    // Không tự đưa số liều/đơn vị thuốc cụ thể (mg, ml/kg, "X viên mỗi ngày") — trợ lý không tư vấn liều
    assert.ok(!/\b\d+\s*(mg|mcg|g|ml|viên)\b/i.test(f.answer), `FAQ ${f.id} chứa liều thuốc cụ thể`)
  }
})
