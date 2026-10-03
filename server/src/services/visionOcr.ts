// Nhận dạng đơn thuốc tiếng Việt từ ảnh bằng Claude Vision (Haiku).
// Dùng native fetch — không cần Anthropic SDK. Cần ANTHROPIC_API_KEY trong .env.

import { logger } from '../utils/logger'

export interface VisionMedication {
  medication_name: string
  dosage: string | null
  reminder_times: string[]
  duration_days: number | null
  confidence: 'low' | 'medium' | 'high'
}

type ScanResult =
  | { ok: true; medications: VisionMedication[]; raw_text: string }
  | { ok: false; error: string }

const CLAUDE_MODEL = 'claude-haiku-4-5-20251001'
const API_URL = 'https://api.anthropic.com/v1/messages'

const SYSTEM_PROMPT = `Bạn là trợ lý nhận dạng đơn thuốc tiếng Việt. Phân tích ảnh đơn thuốc và trích xuất danh sách thuốc.

Trả về JSON hợp lệ, đúng cấu trúc sau (CHỈ JSON, không có text khác):
{
  "raw_text": "<toàn bộ văn bản bạn đọc được trong ảnh>",
  "medications": [
    {
      "medication_name": "<tên thuốc đầy đủ>",
      "dosage": "<liều lượng, vd '500mg — 1 viên/lần' hoặc null>",
      "reminder_times": ["07:00", "19:00"],
      "duration_days": 7,
      "confidence": "high"
    }
  ]
}

Quy tắc reminder_times:
- sáng → "07:00", trưa → "12:00", chiều → "16:00", tối → "19:00"
- "2 lần/ngày" → ["07:00","19:00"]
- "3 lần/ngày" → ["07:00","12:00","19:00"]
- confidence: "high" nếu đọc rõ, "medium" nếu có suy luận, "low" nếu mờ/không chắc`

export async function scanPrescriptionImage(imageUrl: string): Promise<ScanResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return { ok: false, error: 'Tính năng quét ảnh chưa được cấu hình (thiếu ANTHROPIC_API_KEY). Hãy nhập tên thuốc thủ công.' }
  }

  // Tải ảnh về dạng base64 để gửi lên Claude Vision
  let imageBase64: string
  let mediaType: 'image/jpeg' | 'image/png' | 'image/webp'
  try {
    const imgCtl = new AbortController()
    const imgTimer = setTimeout(() => imgCtl.abort(), 15_000)
    const imgRes = await fetch(imageUrl, { signal: imgCtl.signal }).finally(() => clearTimeout(imgTimer))
    if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`)
    const contentType = imgRes.headers.get('content-type') ?? 'image/jpeg'
    mediaType = contentType.includes('png') ? 'image/png' : contentType.includes('webp') ? 'image/webp' : 'image/jpeg'
    const buf = await imgRes.arrayBuffer()
    imageBase64 = Buffer.from(buf).toString('base64')
  } catch (err) {
    logger.warn('visionOcr: lỗi tải ảnh', err)
    return { ok: false, error: 'Không tải được ảnh đơn thuốc. Thử lại hoặc nhập tay.' }
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: [{
          role: 'user',
          content: [{
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: imageBase64 },
          }, {
            type: 'text',
            text: 'Hãy phân tích ảnh đơn thuốc này và trả về JSON danh sách thuốc.',
          }],
        }],
      }),
      signal: (() => { const c = new AbortController(); setTimeout(() => c.abort(), 30_000); return c.signal })(),
    })

    if (!response.ok) {
      const err = await response.text()
      logger.warn('visionOcr: Claude API lỗi', response.status, err)
      return { ok: false, error: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng nhập tay.' }
    }

    const data = await response.json() as { content?: Array<{ type: string; text?: string }> }
    const text = data.content?.find(c => c.type === 'text')?.text ?? ''

    // Trích JSON từ response (đôi khi có ```json ... ``` wrapper)
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      logger.warn('visionOcr: không parse được JSON từ Claude', text.slice(0, 200))
      return { ok: false, error: 'Không nhận dạng được đơn thuốc. Hãy chụp rõ nét, đủ sáng rồi thử lại.' }
    }

    const parsed = JSON.parse(jsonMatch[0]) as { raw_text?: string; medications?: VisionMedication[] }
    if (!Array.isArray(parsed.medications) || parsed.medications.length === 0) {
      return { ok: false, error: 'Không tìm thấy thuốc nào trong ảnh. Kiểm tra lại ảnh đơn thuốc.' }
    }

    return { ok: true, medications: parsed.medications, raw_text: parsed.raw_text ?? '' }
  } catch (err) {
    logger.warn('visionOcr: lỗi gọi Claude', err)
    return { ok: false, error: 'Không kết nối được AI. Vui lòng nhập tên thuốc thủ công.' }
  }
}
