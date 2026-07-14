// Tách văn bản OCR của đơn thuốc tiếng Việt thành danh sách thuốc gợi ý (tên, liều lượng,
// giờ uống, số ngày uống). Đây là heuristic (regex), KHÔNG chính xác tuyệt đối — kết quả
// luôn phải được người dùng xem lại/sửa ở màn hình review trước khi tạo lịch thật
// (xem server/src/routes/prescription.ts).

export interface ParsedMedicationCandidate {
  medication_name: string
  dosage: string | null
  reminder_times: string[]
  duration_days: number | null
  raw_line: string
  confidence: 'low' | 'medium' | 'high'
}

// Số lần/ngày → khung giờ mặc định gợi ý (người dùng có thể sửa lại ở màn review).
const TIME_SLOTS_BY_FREQUENCY: Record<number, string[]> = {
  1: ['07:00'],
  2: ['07:00', '19:00'],
  3: ['07:00', '12:00', '19:00'],
  4: ['07:00', '11:00', '15:00', '19:00'],
}

const PERIOD_TIME: Record<string, string> = {
  'sáng': '07:00',
  'trưa': '12:00',
  'chiều': '16:00',
  'tối': '19:00',
  'khuya': '21:00',
}

/** Đơn thuốc thường đánh số từng thuốc ("1.", "2)", "- ") → mỗi số bắt đầu 1 khối thuốc mới. */
function splitIntoBlocks(text: string): string[] {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (lines.length === 0) return []

  const startsNewBlock = (line: string) => /^(\d{1,2})[.)\-]\s*\S/.test(line)
  const blocks: string[][] = []
  for (const line of lines) {
    if (startsNewBlock(line) || blocks.length === 0) {
      blocks.push([line])
    } else {
      blocks[blocks.length - 1].push(line)
    }
  }
  return blocks.map(b => b.join(' \n '))
}

function extractMedicationName(firstLine: string): string {
  let name = firstLine.replace(/^\d{1,2}[.)\-]\s*/, '')
  // Cắt phần liều lượng/số lượng ra khỏi tên thuốc.
  name = name.split(/,|\(|\d+\s?(?:mg|g|ml|mcg|IU)\b/i)[0]
  return name.trim() || firstLine.trim()
}

function extractDosage(block: string): string | null {
  const strength = block.match(/(\d+(?:[.,]\d+)?\s?(?:mg|g|ml|mcg|IU))\b/i)
  const perDose = block.match(/mỗi lần\s*(\d+)\s*(viên|gói|ống|giọt|ml)/i)
  const parts = [strength?.[1], perDose ? `${perDose[1]} ${perDose[2]}/lần` : null].filter(
    (p): p is string => Boolean(p),
  )
  return parts.length ? parts.join(' — ') : null
}

function extractFrequencyTimes(block: string): { times: string[]; confidence: 'low' | 'medium' | 'high' } {
  const lower = block.toLowerCase()
  const explicitPeriods = Object.keys(PERIOD_TIME).filter(p => lower.includes(p))
  if (explicitPeriods.length > 0) {
    const times = Array.from(new Set(explicitPeriods.map(p => PERIOD_TIME[p]))).sort()
    return { times, confidence: 'high' }
  }

  const freqMatch = lower.match(/(\d)\s*lần\s*\/?\s*ngày|ngày\s*(?:uống\s*)?(\d)\s*lần/)
  const n = freqMatch ? parseInt(freqMatch[1] || freqMatch[2], 10) : null
  if (n && TIME_SLOTS_BY_FREQUENCY[n]) {
    return { times: TIME_SLOTS_BY_FREQUENCY[n], confidence: 'medium' }
  }

  return { times: TIME_SLOTS_BY_FREQUENCY[1], confidence: 'low' }
}

function extractDurationDays(block: string): number | null {
  const lower = block.toLowerCase()
  const m = lower.match(/x\s*(\d{1,3})\s*ngày|trong\s*(\d{1,3})\s*ngày|uống\s*(\d{1,3})\s*ngày/)
  if (!m) return null
  const n = parseInt(m[1] || m[2] || m[3], 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Tách văn bản OCR thô thành danh sách thuốc gợi ý — luôn cần người dùng xem lại trước khi lưu. */
export function parsePrescriptionText(rawText: string): ParsedMedicationCandidate[] {
  const blocks = splitIntoBlocks(rawText)
  const candidates: ParsedMedicationCandidate[] = []

  for (const block of blocks) {
    const firstLine = block.split('\n')[0]
    const name = extractMedicationName(firstLine)
    if (!name || name.length < 2) continue

    const dosage = extractDosage(block)
    const { times, confidence } = extractFrequencyTimes(block)
    const duration_days = extractDurationDays(block)

    candidates.push({ medication_name: name, dosage, reminder_times: times, duration_days, raw_line: block, confidence })
  }

  return candidates
}
