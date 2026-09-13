import { useEffect, useRef, useState } from 'react'
import { Card } from './Card'
import { calendarService, VoiceReminder } from '../services/calendarService'

interface Props {
  familyId: string
  elder?: boolean
}

/**
 * Thẻ "Nhắc bằng giọng nói" (Commad.md #8).
 * Hiển thị câu nhắc hôm nay; nếu backend đã dựng audio (Supertonic) thì phát bằng <audio>.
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

  const play = () => {
    if (!reminder?.audio_url) return
    if (!audioRef.current) audioRef.current = new Audio(reminder.audio_url)
    audioRef.current.onended = () => setPlaying(false)
    audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }

  if (loading || !reminder) return null

  return (
    <Card padding="md" className="bg-primary-light border border-primary/15">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">🔊</span>
        <h3 className={`font-extrabold text-primary-dark ${elder ? 'text-xl' : 'text-base'}`}>Lời nhắc hôm nay</h3>
      </div>
      <p className={`text-ink leading-relaxed ${elder ? 'text-xl' : 'text-sm'}`}>{reminder.text}</p>
      {reminder.audio_url && (
        <button
          onClick={play}
          disabled={playing}
          className={`mt-3 inline-flex items-center gap-2 rounded-full bg-primary text-white font-bold hover:bg-primary-dark transition-colors disabled:opacity-60 ${playing ? 'animate-pulse-subtle' : ''} ${elder ? 'text-lg px-5 py-2.5' : 'text-sm px-4 py-2'}`}
        >
          {playing ? '🔊 Đang đọc...' : '▶ Nghe đọc'}
        </button>
      )}
    </Card>
  )
}
