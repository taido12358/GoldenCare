import { Avatar } from '../Avatar'
import { LazyImage } from '../LazyImage'
import { Icon } from '../Icon'
import { REACTIONS } from '../../config/constants'
import type { ReactionType } from '../../services/greetingService'

/** Tin đã chuẩn hoá để hiển thị — dùng chung cho trò chuyện 1-1 và "Cả nhà". */
export interface ChatMessage {
  id: string
  mine: boolean
  content: string
  photo_url: string | null
  occasion: string | null
  created_at: string
  reaction: ReactionType | null
  read_at: string | null
  senderName: string
  senderAvatar: string | null
  /** Đang gửi / gửi lỗi (tin tạm ở máy, chưa có id thật). */
  status?: 'sending' | 'failed'
}

const REACTION_ORDER: ReactionType[] = ['heart', 'smile', 'thanks']

export function dayLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date(); const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Hôm nay'
  if (d.toDateString() === yesterday.toDateString()) return 'Hôm qua'
  return d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

interface BubbleProps {
  m: ChatMessage
  /** Hiện tên + ảnh người gửi (luồng "Cả nhà" có nhiều người nói). */
  showSender?: boolean
  onReact?: (id: string, r: ReactionType) => void
  onRetry?: (id: string) => void
  onOpenPhoto?: (url: string) => void
  /** Ông bà: chữ ≥ 24px, nút cảm xúc to (ràng buộc ii). */
  large?: boolean
}

export function ChatBubble({ m, showSender = false, onReact, onRetry, onOpenPhoto, large = false }: BubbleProps) {
  const meta = large ? 'text-2xl' : 'text-[11px]'
  return (
    <div className={`flex gap-2 items-end animate-fade-in ${m.mine ? 'flex-row-reverse' : 'flex-row'}`} style={{ opacity: 0 }}>
      {!m.mine && showSender && <Avatar src={m.senderAvatar} name={m.senderName} size="sm" className="flex-shrink-0 mb-5" />}
      <div className={`max-w-[82%] sm:max-w-[70%] flex flex-col gap-1 ${m.mine ? 'items-end' : 'items-start'}`}>
        {!m.mine && showSender && <span className={`${large ? 'text-2xl' : 'text-xs'} font-bold text-ink-soft ml-1`}>{m.senderName}</span>}
        {m.occasion && m.occasion !== 'goal_achieved' && (
          <span className={`${meta} font-bold px-2 py-0.5 rounded-full ${m.mine ? 'bg-primary/10 text-primary' : 'bg-secondary-light text-secondary-dark'}`}>
            {m.occasion}
          </span>
        )}
        {m.photo_url && (
          <LazyImage
            src={m.photo_url}
            wrapperClassName="rounded-2xl border border-border/30 w-56 sm:w-64 aspect-[4/3] cursor-zoom-in"
            imgClassName="object-cover"
            onClick={() => onOpenPhoto?.(m.photo_url!)}
          />
        )}
        <div
          className={`px-4 py-2.5 rounded-3xl ${large ? 'text-2xl' : 'text-[15px]'} leading-relaxed whitespace-pre-wrap break-words ${
            m.mine ? 'bg-primary text-on-primary rounded-br-md' : 'bg-surface border border-border/60 text-ink rounded-bl-md shadow-sm'
          } ${m.status === 'sending' ? 'opacity-60' : ''} ${m.status === 'failed' ? 'ring-2 ring-danger/50' : ''}`}
        >
          {m.content}
        </div>

        <div className="flex items-center gap-2 px-1 min-h-[1.25rem]">
          {m.status === 'failed' ? (
            <button type="button" onClick={() => onRetry?.(m.id)} className={`${large ? 'text-2xl' : 'text-xs'} font-bold text-danger inline-flex items-center gap-1 py-1`}>
              <Icon name="warning" size={12} /> Chưa gửi được — bấm để thử lại
            </button>
          ) : (
            <span className={`${meta} text-ink-soft`}>{m.status === 'sending' ? 'Đang gửi…' : timeOf(m.created_at)}</span>
          )}
          {m.mine && !m.status && m.read_at && <span className={`${meta} text-ink-soft inline-flex items-center gap-0.5`}><Icon name="eye" size={11} /> Đã xem</span>}
          {m.reaction && <span className="text-base leading-none" title={REACTIONS[m.reaction]?.label}>{REACTIONS[m.reaction]?.icon}</span>}
          {!m.mine && !m.status && onReact && (
            <span className="inline-flex items-center gap-0.5">
              {REACTION_ORDER.map(r => (
                <button
                  key={r}
                  type="button"
                  aria-label={REACTIONS[r].label}
                  aria-pressed={m.reaction === r}
                  onClick={() => onReact(m.id, r)}
                  className={`${large ? 'w-14 h-14 text-3xl' : 'w-8 h-8 text-base'} rounded-full leading-none flex items-center justify-center transition-colors hover:bg-warm-100 ${m.reaction === r ? 'bg-primary-light' : 'opacity-60 hover:opacity-100'}`}
                >
                  {REACTIONS[r].icon}
                </button>
              ))}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
