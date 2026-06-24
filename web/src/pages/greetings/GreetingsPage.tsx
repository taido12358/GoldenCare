import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { greetingService, Greeting } from '../../services/greetingService'
import { Button } from '../../components/Button'
import { Avatar } from '../../components/Avatar'
import { PageLoader } from '../../components/Spinner'
import { REACTIONS } from '../../config/constants'

export default function GreetingsPage() {
  const navigate = useNavigate()
  const [greetings, setGreetings] = useState<Greeting[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    greetingService.getReceivedGreetings().then(r => setGreetings(r.data.data.greetings)).finally(() => setLoading(false))
  }, [])

  const handleReact = async (gid: string, reaction: 'heart' | 'smile' | 'thanks') => {
    try {
      await greetingService.react(gid, reaction)
      setGreetings(prev => prev.map(g => g.id === gid ? { ...g, reaction } : g))
    } catch { /* ignore */ }
  }

  return (
    <div className="page-container">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink">Lời chúc</h1>
        <Button size="sm" onClick={() => navigate('/greetings/send')}>💌 Gửi lời chúc</Button>
      </div>

      {loading ? <PageLoader /> : greetings.length === 0 ? (
        <div className="text-center py-12 bg-surface rounded-2xl border border-border">
          <div className="text-5xl mb-3">💌</div>
          <p className="font-medium text-ink mb-1">Chưa có lời chúc</p>
          <p className="text-sm text-muted mb-4">Hãy gửi lời chúc đến người thân</p>
          <Button onClick={() => navigate('/greetings/send')}>Gửi lời chúc</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {greetings.map(g => (
            <div key={g.id} className={`bg-surface rounded-2xl border p-5 shadow-card ${!g.read_at ? 'border-primary/30 bg-primary-light/10' : 'border-border'}`}>
              <div className="flex items-center gap-3 mb-3">
                <Avatar src={g.sender.avatar_url} name={g.sender.name} size="md" />
                <div className="flex-1">
                  <p className="font-semibold text-ink">{g.sender.name}</p>
                  <p className="text-xs text-muted">{new Date(g.created_at).toLocaleString('vi-VN')}</p>
                </div>
                {!g.read_at && <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />}
              </div>
              {g.occasion && <p className="text-xs text-primary font-medium mb-2">{g.occasion}</p>}
              {g.photo_url && <img src={g.photo_url} alt="" className="w-full rounded-xl mb-3 object-cover max-h-56" />}
              <p className="text-sm text-ink leading-relaxed">{g.content}</p>
              <div className="flex gap-2 mt-3">
                {(Object.entries(REACTIONS) as [keyof typeof REACTIONS, typeof REACTIONS[keyof typeof REACTIONS]][]).map(([key, r]) => (
                  <button key={key} onClick={() => handleReact(g.id, key)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-colors ${g.reaction === key ? 'bg-primary-light border-primary text-primary' : 'border-border hover:bg-bg'}`}>
                    {r.icon} {r.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
