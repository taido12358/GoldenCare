import { useEffect, useRef, useState } from 'react'
import { Card } from './Card'
import { Icon } from './Icon'
import { calendarService, VoiceReminder } from '../services/calendarService'
import { canSpeak, speak } from '../utils/speech'

interface Props {
  familyId: string
  elder?: boolean
}

/**
 * Thẻ "Nhắc bằng giọng nói hôm nay" (Commad.md #8) theo Figma: ô icon hồng đào bo 10px + tiêu đề
 * + nội dung nhắc + nút phát tròn màu cam bên phải. Nếu backend đã dựng audio (Supertonic) thì
 * phát bằng <audio>.
 */
export function VoiceReminderCard({ familyId, elder = false }: Props) {
  const [reminder, setReminder] = useState<VoiceReminder | null>(null)
  const [loading, setLoading] = useState(true)
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    let alive = true
    calendarService.getVoiceReminderToday(familyId)
      .then(r => { if (alive) setReminder(r.data.data.reminder) })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [familyId])

  // Server không có TTS (hoặc file audio lỗi/không phát được) → đọc bằng giọng của trình duyệt.
  const speakFallback = (text: string) => {
    setPlaying(true)
    speak(text, () => setPlaying(false))
  }

  const play = () => {
    if (!reminder) return
    if (!reminder.audio_url) { speakFallback(reminder.text); return }
    if (!audioRef.current) audioRef.current = new Audio(reminder.audio_url)
    audioRef.current.onended = () => setPlaying(false)
    audioRef.current.onerror = () => speakFallback(reminder.text)
    audioRef.current.play().then(() => setPlaying(true)).catch(() => speakFallback(reminder.text))
  }

  if (loading || !reminder) return null
  const canPlay = !!reminder.audio_url || canSpeak()

  return (
    <Card padding="none" className="border border-border p-5 md:p-6 space-y-3 !shadow-none animate-slide-up" style={{ opacity: 0 }}>
      <div className="flex items-center gap-3">
        <span className="inline-flex h-9 w-12 items-center justify-center rounded-full bg-primary-light text-primary-dark flex-shrink-0">
          <Icon name="speaker-high" size={22} />
        </span>
        <h2 className={`flex-1 font-display font-extrabold text-ink leading-tight ${elder ? 'text-2xl' : 'text-lg'}`}>Nhắc bằng giọng nói hôm nay</h2>
        {canPlay && (
          <button
            onClick={play}
            disabled={playing}
            aria-label={playing ? 'Đang đọc' : 'Nghe đọc'}
            className="flex-shrink-0 text-primary-dark hover:text-primary transition-colors disabled:opacity-60"
          >
            <Icon name="play-circle" size={elder ? 48 : 40} />
          </button>
        )}
      </div>
      <p className={`text-ink-soft leading-relaxed ${elder ? 'text-2xl' : 'text-sm'}`}>{reminder.text}</p>
    </Card>
  )
}
