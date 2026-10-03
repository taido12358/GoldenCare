// Nhận dạng đơn thuốc tiếng Việt từ ảnh bằng vision model qua OpenRouter.
// Dùng native fetch — không cần SDK. Cần OPENROUTER_API_KEY trong .env.
// Model cấu hình qua OPENROUTER_VISION_MODEL (default: google/gemini-flash-1.5).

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

const API_URL = 'https://openrouter.ai/api/v1/chat/completions'
const DEFAULT_MODEL = 'google/gemini-flash-1.5'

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
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    return { ok: false, error: 'Tính năng quét ảnh chưa được cấu hình (thiếu OPENROUTER_API_KEY). Hãy nhập tên thuốc thủ công.' }
  }

  const model = process.env.OPENROUTER_VISION_MODEL ?? DEFAULT_MODEL

  // Tải ảnh về dạng base64
  let imageBase64: string
  let mediaType: string
  try {
    const imgCtl = new AbortController()
    const imgTimer = setTimeout(() => imgCtl.abort(), 15_000)
    const imgRes = await fetch(imageUrl, { signal: imgCtl.signal }).finally(() => clearTimeout(imgTimer))
    if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`)
    const contentType = imgRes.headers.get('content-type') ?? 'image/jpeg'
    mediaType = contentType.split(';')[0].trim()
    const buf = await imgRes.arrayBuffer()
    imageBase64 = Buffer.from(buf).toString('base64')
  } catch (err) {
    logger.warn('visionOcr: lỗi tải ảnh', err)
    return { ok: false, error: 'Không tải được ảnh đơn thuốc. Thử lại hoặc nhập tay.' }
  }

  try {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), 30_000)
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://goldenmemories.vn',
        'X-Title': 'GoldenCare',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: `data:${mediaType};base64,${imageBase64}` } },
              { type: 'text', text: 'Hãy phân tích ảnh đơn thuốc này và trả về JSON danh sách thuốc.' },
            ],
          },
        ],
      }),
      signal: ctl.signal,
    }).finally(() => clearTimeout(timer))

    if (!response.ok) {
      const err = await response.text()
      logger.warn('visionOcr: OpenRouter lỗi', response.status, err)
      return { ok: false, error: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng nhập tay.' }
    }

    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
    const text = data.choices?.[0]?.message?.content ?? ''

    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      logger.warn('visionOcr: không parse được JSON', text.slice(0, 200))
      return { ok: false, error: 'Không nhận dạng được đơn thuốc. Hãy chụp rõ nét, đủ sáng rồi thử lại.' }
    }

    const parsed = JSON.parse(jsonMatch[0]) as { raw_text?: string; medications?: VisionMedication[] }
    if (!Array.isArray(parsed.medications) || parsed.medications.length === 0) {
      return { ok: false, error: 'Không tìm thấy thuốc nào trong ảnh. Kiểm tra lại ảnh đơn thuốc.' }
    }

    return { ok: true, medications: parsed.medications, raw_text: parsed.raw_text ?? '' }
  } catch (err) {
    logger.warn('visionOcr: lỗi gọi OpenRouter', err)
    return { ok: false, error: 'Không kết nối được AI. Vui lòng nhập tên thuốc thủ công.' }
  }
}
