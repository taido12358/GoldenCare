import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { greetingService, type ConversationItem, type FamilyThreadSummary } from '../../services/greetingService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { usePolling } from '../../hooks/usePolling'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cacheGet, cacheSet } from '../../utils/pageCache'

/** "10:05" hôm nay · "Hôm qua" · "08/10". */
function shortTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date(); const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1)
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === yesterday.toDateString()) return 'Hôm qua'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}

const roleText = (c: ConversationItem) => (c.role === 'elder' || c.family_role === 'elder' ? 'Người thân lớn tuổi' : c.family_role === 'admin' ? 'Quản trị gia đình' : '')

/**
 * Lời chúc: danh sách trò chuyện kiểu ứng dụng nhắn tin. "Cả nhà" ghim trên cùng; bấm một người để mở khung chat.
 * (Soạn lời chúc theo dịp lễ cho nhiều người vẫn có ở nút "Gửi lời chúc nhân dịp…".)
 */
export default function GreetingsPage() {
  const navigate = useNavigate()
  const me = useAuthStore(s => s.user)
  const { currentFamily } = useFamilyStore()
  const setGlobalUnread = useGreetingUnreadStore(s => s.setCount)
  // Danh sách trò chuyện được đệm theo (gia đình, tài khoản): quay lại tab là hiện ngay, làm mới ngầm ở nền.
  const cacheKey = `greet:list:${currentFamily?.id ?? ''}:${me?.id ?? ''}`
  const cached = cacheGet<{ items: ConversationItem[]; family: FamilyThreadSummary }>(cacheKey)
  const [items, setItems] = useState<ConversationItem[]>(cached?.items ?? [])
  const [family, setFamily] = useState<FamilyThreadSummary | null>(cached?.family ?? null)
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!currentFamily) { setLoading(false); return }
    try {
      const r = await greetingService.getConversations(currentFamily.id)
      cacheSet(`greet:list:${currentFamily.id}:${me?.id ?? ''}`, { items: r.data.data.conversations, family: r.data.data.family_thread })
      setItems(r.data.data.conversations)
      setFamily(r.data.data.family_thread)
      setGlobalUnread(r.data.data.conversations.reduce((s, c) => s + c.unread, 0) + r.data.data.family_thread.unread)
      setError('')
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không tải được danh sách. Bạn thử lại nhé.'))
    } finally {
      setLoading(false)
    }
  }, [currentFamily, setGlobalUnread, me?.id])

  useEffect(() => { void load() }, [load])
  usePolling(load, 30_000, !!currentFamily)

  const preview = (content: string | null, photo: string | null, lastSender: string | null) => {
    if (!content && !photo) return null
    const mine = lastSender === me?.id
    const body = content && content !== '📷' ? content : '📷 Ảnh'
    return `${mine ? 'Bạn: ' : ''}${body}`
  }

  return (
    <div className="page-container space-y-5 animate-fade-in max-w-2xl">
      <PageHeader
        variant="hero"
        tone="rose"
        icon={<Icon name="mail-heart" size={24} />}
        title="Lời chúc"
        subtitle="Nhắn tin, gửi ảnh và yêu thương cho người thân"
        actions={
          <Button size="sm" onClick={() => navigate('/greetings/send')} className="!bg-white !text-primary hover:!bg-white hover:!brightness-100">
            <Icon name="gift" size={14} /> Chúc nhân dịp…
          </Button>
        }
      />

      {/* Gửi nhanh — 1-chạm mở trang soạn lời chúc với mẫu sẵn */}
      {!loading && !error && (
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-muted uppercase tracking-[0.1em] ml-1">Gửi nhanh</p>
          <div className="flex flex-wrap gap-2">
            {[
              { label: '☀️ Chúc buổi sáng', text: 'Chúc buổi sáng tốt lành nhé!' },
              { label: '❤️ Hỏi thăm sức khỏe', text: 'Dạo này có khỏe không? Mình nhớ gia đình lắm!' },
              { label: '🌙 Ngủ ngon', text: 'Chúc ngủ ngon, sức khỏe dồi dào nhé!' },
              { label: '🎂 Chúc mừng sinh nhật', text: 'Chúc mừng sinh nhật! Mong bạn luôn khỏe mạnh và hạnh phúc 🎉' },
            ].map(t => (
              <button
                key={t.label}
                onClick={() => navigate(`/greetings/send?text=${encodeURIComponent(t.text)}`)}
                className="inline-flex items-center px-3 py-2 rounded-2xl bg-surface border border-border/70 text-sm font-semibold text-ink-soft hover:bg-primary-light hover:text-primary hover:border-primary/30 transition-colors"
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : error && items.length === 0 ? (
        <EmptyState icon={<Icon name="warning" size={36} />} title="Chưa tải được" message={error} action={<Button size="sm" onClick={() => { setLoading(true); void load() }}>Thử lại</Button>} />
      ) : (
        <ul className="bg-surface rounded-3xl border border-border/70 shadow-card divide-y divide-border/60 overflow-hidden" aria-label="Danh sách trò chuyện">
          <li>
            <button onClick={() => navigate('/greetings/family')} className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left hover:bg-warm-50 active:bg-warm-100 transition-colors">
              <span className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center flex-shrink-0"><Icon name="users" size={24} /></span>
              <span className="flex-1 min-w-0">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-extrabold text-ink">Cả nhà</span>
                  <span className="text-xs text-muted flex-shrink-0">{shortTime(family?.last_at ?? null)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className={`text-sm truncate ${family?.unread ? 'font-bold text-ink' : 'text-ink-soft'}`}>
                    {preview(family?.last_content ?? null, null, family?.last_sender_id ?? null) ?? 'Gửi một lời cho tất cả mọi người'}
                  </span>
                  {!!family?.unread && <UnreadBadge n={family.unread} />}
                </span>
              </span>
            </button>
          </li>
          {items.map(c => {
            const text = preview(c.last_content, c.last_photo, c.last_sender_id)
            return (
              <li key={c.id}>
                <button onClick={() => navigate(`/greetings/${c.id}`)} className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left hover:bg-warm-50 active:bg-warm-100 transition-colors">
                  <Avatar src={c.avatar_url} name={c.name} size="xl" className="!w-12 !h-12" />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-extrabold text-ink truncate">{c.name ?? 'Thành viên'}
                        {roleText(c) && <span className="ml-2 text-[11px] font-bold text-secondary-dark bg-secondary-light rounded-full px-2 py-0.5 align-middle">{roleText(c)}</span>}
                      </span>
                      <span className="text-xs text-muted flex-shrink-0">{shortTime(c.last_at)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className={`text-sm truncate ${c.unread ? 'font-bold text-ink' : 'text-ink-soft'}`}>{text ?? 'Gửi lời chào đầu tiên 👋'}</span>
                      {c.unread > 0 && <UnreadBadge n={c.unread} />}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
          {items.length === 0 && (
            <li className="px-6 py-10 text-center space-y-4">
              <p className="text-4xl">💌</p>
              <div>
                <p className="font-bold text-ink">Chưa có ai để trò chuyện</p>
                <p className="text-sm text-ink-soft mt-1">Mời người thân vào gia đình để bắt đầu gửi lời chúc và chia sẻ khoảnh khắc.</p>
              </div>
              <Button size="sm" onClick={() => navigate('/family-group')}>
                <Icon name="user-plus" size={14} /> Mời người thân
              </Button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

function UnreadBadge({ n }: { n: number }) {
  return (
    <span aria-label={`${n} tin chưa đọc`} className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-primary text-white text-[11px] font-extrabold flex items-center justify-center flex-shrink-0">
      {n > 9 ? '9+' : n}
    </span>
  )
}
