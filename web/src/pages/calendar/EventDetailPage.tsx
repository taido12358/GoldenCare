import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Icon } from '../../components/Icon'
import { StateError } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { eventLunarLabel } from '../../components/EventDateBadge'
import { EVENT_TYPES } from '../../config/constants'
import { useFamilyStore } from '../../store/useFamilyStore'
import {
  calendarService, CalendarEvent, EventTodo, EventInvitee, Recurrence,
} from '../../services/calendarService'
import { memoryService, Memory } from '../../services/memoryService'
import { greetingService, LinkedGreeting } from '../../services/greetingService'
import { LazyImage } from '../../components/LazyImage'
import { downloadBlob } from '../../utils/downloadBlob'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

const RECURRENCE_LABELS: Record<Recurrence, string> = {
  none: 'Không lặp', daily: 'Hằng ngày', weekly: 'Hằng tuần',
  monthly: 'Hằng tháng', yearly: 'Hằng năm (Dương)', lunar_yearly: 'Hằng năm (Âm)',
}

const STATUS_LABELS: Record<EventInvitee['status'], string> = {
  pending: 'Chưa mời', invited: 'Đã mời', confirmed: 'Sẽ đến', declined: 'Không đến',
}
// Vòng tròn trạng thái theo màu: xanh sage = sẽ đến, xám = không đến, vàng đồng nét đứt = chưa/đã mời
const STATUS_RING: Record<EventInvitee['status'], string> = {
  pending: 'border-2 border-dashed border-secondary/50 bg-secondary-light text-secondary-dark',
  invited: 'border-2 border-dashed border-secondary bg-secondary-light text-secondary-dark',
  confirmed: 'border-2 border-sage bg-sage-light text-sage',
  declined: 'border-2 border-warm-300 bg-warm-100 text-ink-faint',
}
const STATUS_ORDER: EventInvitee['status'][] = ['pending', 'invited', 'confirmed', 'declined']
const initial = (name: string) => name.trim().charAt(0).toUpperCase() || '?'
const isDone = (t: EventTodo) => t.is_done === 1 || t.is_done === true

export default function EventDetailPage() {
  const navigate = useNavigate()
  const { id = '' } = useParams()
  const { currentFamily } = useFamilyStore()
  const isHoliday = id.startsWith('holiday:')

  const [event, setEvent] = useState<CalendarEvent | null>(null)
  const [todos, setTodos] = useState<EventTodo[]>([])
  const [invitees, setInvitees] = useState<EventInvitee[]>([])
  const [loading, setLoading] = useState(true)
  const [newTodo, setNewTodo] = useState('')
  const [newInvitee, setNewInvitee] = useState('')

  // Bug thật: trước đây lỗi ở Promise.all (404 sự kiện đã xoá, link hỏng, hoặc — kể từ khi sửa luật
  // riêng tư ở calendar.ts — 1 sự kiện riêng tư của người khác) bị `.catch(() => {})` nuốt hoàn toàn.
  // `event` giữ nguyên null nhưng UI bên dưới vẫn render nguyên khối "Việc cần làm (0)"/"Người cần
  // mời (0)" kèm nút thêm/xoá còn sống — bấm vào chỉ tự rước thêm lỗi 404 khác, không có thông báo
  // rõ ràng nào cho biết sự kiện không tồn tại/không xem được. Thêm cờ notFound để hiện đúng trạng
  // thái thay vì màn hình trống khó hiểu.
  const [notFound, setNotFound] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [linkedMemories, setLinkedMemories] = useState<Memory[]>([])
  const [linkedGreetings, setLinkedGreetings] = useState<LinkedGreeting[]>([])

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const fid = currentFamily.id
    if (isHoliday) {
      calendarService.getEvent(fid, id)
        .then(ev => setEvent(ev.data.data.event))
        .catch(() => setNotFound(true))
        .finally(() => setLoading(false))
      return
    }
    Promise.all([
      calendarService.getEvent(fid, id),
      calendarService.getTodos(fid, id),
      calendarService.getInvitees(fid, id),
      memoryService.getMemoriesByEvent(fid, id).catch(() => null),
      greetingService.getGreetingsByEvent(fid, id).catch(() => null),
    ]).then(([ev, td, inv, mem, greet]) => {
      setEvent(ev.data.data.event)
      setTodos(td.data.data.todos)
      setInvitees(inv.data.data.invitees)
      if (mem) setLinkedMemories(mem.data.data.memories)
      if (greet) setLinkedGreetings(greet.data.data.greetings)
    }).catch(() => setNotFound(true)).finally(() => setLoading(false))
  }, [currentFamily, id, isHoliday])

  if (loading) {
    return (
      <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6" aria-busy="true" aria-label="Đang tải sự kiện">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-36 w-full !rounded-4xl" />
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6">
          <Skeleton className="h-56 w-full !rounded-4xl" />
          <Skeleton className="h-40 w-full !rounded-4xl" />
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
        <Link to="/calendar" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary-dark hover:underline">
          <Icon name="arrow-left" size={18} /> Quay lại Lịch
        </Link>
        <StateError
          title="Chưa xem được sự kiện"
          message="Sự kiện có thể đã bị xoá, bạn không có quyền xem, hoặc mạng đang chập chờn. Bấm Thử lại, hoặc quay về Lịch."
          onRetry={() => window.location.reload()}
        />
      </div>
    )
  }

  const fid = currentFamily?.id ?? ''
  const doneCount = todos.filter(isDone).length

  const addTodo = async () => {
    if (!newTodo.trim()) return
    try {
      const r = await calendarService.addTodo(fid, id, newTodo.trim())
      setTodos(prev => [...prev, r.data.data.todo]); setNewTodo('')
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thêm được việc cần làm'))
    }
  }
  const applyTemplate = async () => {
    try {
      const r = await calendarService.applyTodoTemplate(fid, id, event?.event_type)
      setTodos(r.data.data.todos)
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không áp dụng được mẫu việc cần làm'))
    }
  }
  const toggleTodo = async (t: EventTodo) => {
    const next = !isDone(t)
    setTodos(prev => prev.map(x => x.id === t.id ? { ...x, is_done: next ? 1 : 0 } : x))
    try {
      await calendarService.updateTodo(fid, id, t.id, { is_done: next })
    } catch (err: unknown) {
      setTodos(prev => prev.map(x => x.id === t.id ? { ...x, is_done: isDone(t) ? 1 : 0 } : x))
      toast.error(getFriendlyErrorMessage(err, 'Không cập nhật được việc cần làm'))
    }
  }
  const removeTodo = async (tid: string) => {
    const prevTodos = todos
    setTodos(prev => prev.filter(x => x.id !== tid))
    try {
      await calendarService.deleteTodo(fid, id, tid)
    } catch (err: unknown) {
      setTodos(prevTodos)
      toast.error(getFriendlyErrorMessage(err, 'Không xoá được việc cần làm'))
    }
  }
  const addInvitee = async () => {
    if (!newInvitee.trim()) return
    try {
      const r = await calendarService.addInvitee(fid, id, { name: newInvitee.trim() })
      setInvitees(prev => [...prev, r.data.data.invitee]); setNewInvitee('')
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không thêm được người cần mời'))
    }
  }
  const cycleStatus = async (inv: EventInvitee) => {
    const next = STATUS_ORDER[(STATUS_ORDER.indexOf(inv.status) + 1) % STATUS_ORDER.length]
    setInvitees(prev => prev.map(i => i.id === inv.id ? { ...i, status: next } : i))
    try {
      await calendarService.updateInvitee(fid, id, inv.id, { status: next })
    } catch (err: unknown) {
      setInvitees(prev => prev.map(i => i.id === inv.id ? { ...i, status: inv.status } : i))
      toast.error(getFriendlyErrorMessage(err, 'Không cập nhật được trạng thái mời'))
    }
  }
  const removeInvitee = async (iid: string) => {
    const prevInvitees = invitees
    setInvitees(prev => prev.filter(i => i.id !== iid))
    try {
      await calendarService.deleteInvitee(fid, id, iid)
    } catch (err: unknown) {
      setInvitees(prevInvitees)
      toast.error(getFriendlyErrorMessage(err, 'Không xoá được người cần mời'))
    }
  }
  // Bug thật: trước đây dùng `confirm()` gốc trình duyệt — cùng lớp lỗi đã sửa ở
  // MemoryDetailPage.tsx/CalendarPage.tsx (không đồng bộ ConfirmModal, chặn hoàn toàn trình duyệt).
  const doDelete = async () => {
    setDeleting(true)
    try {
      await calendarService.deleteEvent(fid, id)
      navigate('/calendar')
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không xoá được sự kiện'))
      setDeleting(false)
    }
  }

  const handleExportIcs = async () => {
    if (!fid) return
    try {
      const res = await calendarService.exportEventIcs(fid, id)
      downloadBlob(res.data, `${(event?.title || 'su-kien').replace(/[^\p{L}\p{N} _-]/gu, '')}.ics`)
      toast.success('Đã tải file .ics — mở file để thêm vào Google/Outlook/Apple Calendar.')
    } catch {
      toast.error('Không thể xuất lịch. Vui lòng thử lại.')
    }
  }

  // Thiết kế `06 · Lịch & Sự kiện` → "Chi tiết sự kiện". Banner luôn có ngày âm song song (ràng buộc iv).
  const et = event ? EVENT_TYPES[event.event_type] : null
  const solarText = event ? new Date(`${event.solar_date.slice(0, 10)}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }) : ''
  const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6 space-y-4'
  const bannerBtn = 'inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border-2 border-white/60 text-sm font-bold hover:bg-white/15'

  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <Link to="/calendar" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary-dark hover:underline">
        <Icon name="arrow-left" size={18} /> Quay lại Lịch
      </Link>

      <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white flex flex-col md:flex-row md:items-center gap-5 animate-fade-in">
        <div className="flex-1 min-w-0 space-y-1.5">
          {et && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
              {event?.category_icon ? <span aria-hidden>{event.category_icon}</span> : <Icon name={et.iconName} size={16} />}
              {event?.category_name || et.label}
            </span>
          )}
          <h1 className="font-display text-[26px] md:text-[32px] font-extrabold leading-tight break-words animate-slide-down" style={{ animationDelay: '60ms', opacity: 0 }}>{event?.title || 'Sự kiện'}</h1>
          {event && (
            <p className="text-sm font-bold">
              <span className="capitalize">{solarText}</span> · {eventLunarLabel(event).replace(' âm', '')} âm lịch
              {event.family_id !== currentFamily?.id && event.family_name ? ` · ${event.family_name}` : ''}
            </p>
          )}
        </div>
        {(event || isHoliday) && (
          <div className="self-start md:self-auto flex flex-wrap gap-2">
            {!isHoliday && (
              <Link to={`/calendar/add?edit=${id}`} className={bannerBtn}><Icon name="edit" size={18} /> Sửa</Link>
            )}
            <button type="button" onClick={handleExportIcs} className={bannerBtn}><Icon name="download" size={18} /> Xuất .ics</button>
            {!isHoliday && (
              <button
                type="button"
                onClick={() => navigate(`/greetings/send?event_id=${id}&event_title=${encodeURIComponent(event?.title ?? '')}&occasion=${encodeURIComponent(event?.event_type ?? '')}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-surface text-sm font-bold text-primary-dark hover:brightness-95"
              >
                <Icon name="mail-heart" size={18} /> Gửi lời chúc
              </button>
            )}
          </div>
        )}
      </section>

      {isHoliday ? (
        <p className="rounded-3xl bg-surface border border-border px-5 py-4 text-sm text-ink-soft">Đây là ngày lễ truyền thống được thêm tự động — không thể chỉnh sửa.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
          <div className="space-y-5 min-w-0">
            {/* Việc cần làm */}
            <section className={card}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-extrabold text-ink">Việc cần làm {todos.length > 0 && <span className="text-ink-soft font-bold">· {doneCount}/{todos.length}</span>}</h2>
                {todos.length === 0 && <button onClick={applyTemplate} className="text-sm font-bold text-primary-dark hover:underline">Dùng danh sách mẫu</button>}
              </div>
              {todos.length === 0 ? (
                <p className="text-sm text-ink-soft">Chưa có việc nào. Thêm mới hoặc dùng danh sách mẫu gợi ý.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {todos.map((t, i) => (
                    <li key={t.id} className="flex items-center gap-3 py-2.5 animate-slide-up" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
                      <input type="checkbox" checked={isDone(t)} onChange={() => toggleTodo(t)} aria-label={`Đã xong: ${t.title}`}
                        className="rounded border-border w-5 h-5 text-sage focus:ring-sage/20 cursor-pointer" />
                      <span className={`flex-1 text-sm ${isDone(t) ? 'line-through text-ink-soft' : 'font-semibold text-ink'}`}>{t.title}</span>
                      <button onClick={() => removeTodo(t.id)} aria-label={`Xoá việc "${t.title}"`} className="w-8 h-8 rounded-full flex items-center justify-center text-ink-soft hover:bg-danger-light hover:text-danger hover:scale-110 transition-all duration-150"><Icon name="x" size={16} /></button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <Input className="flex-1" aria-label="Việc cần làm mới" placeholder="Thêm việc cần làm…" value={newTodo}
                  onChange={e => setNewTodo(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTodo() } }} />
                <Button type="button" onClick={addTodo}>Thêm</Button>
              </div>
            </section>

            {/* Người được mời */}
            <section className={card}>
              <h2 className="font-display text-lg font-extrabold text-ink">Người được mời · {invitees.length}</h2>
              {invitees.length === 0 ? (
                <p className="text-sm text-ink-soft">Chưa có ai trong danh sách mời.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {invitees.map((inv, i) => (
                    <li key={inv.id} className="flex items-center gap-3 py-2.5 animate-slide-right" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
                      <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-extrabold flex-shrink-0 ${STATUS_RING[inv.status]}`}>{initial(inv.name)}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold text-ink truncate">{inv.name}</span>
                        {inv.phone && <span className="block text-xs text-ink-soft">{inv.phone}</span>}
                      </span>
                      <button onClick={() => cycleStatus(inv)} className="px-3 py-1 rounded-full bg-primary-light text-primary-dark text-xs font-bold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 flex-shrink-0">{STATUS_LABELS[inv.status]}</button>
                      <button onClick={() => removeInvitee(inv.id)} aria-label={`Xoá ${inv.name} khỏi danh sách mời`} className="w-8 h-8 rounded-full flex items-center justify-center text-ink-soft hover:bg-danger-light hover:text-danger hover:scale-110 flex-shrink-0 transition-all duration-150"><Icon name="x" size={16} /></button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <Input className="flex-1" aria-label="Người cần mời mới" placeholder="Thêm người cần mời…" value={newInvitee}
                  onChange={e => setNewInvitee(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addInvitee() } }} />
                <Button type="button" onClick={addInvitee}>Thêm</Button>
              </div>
            </section>

            {/* Kỷ niệm gắn với sự kiện */}
            <section className={card}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-extrabold text-ink">Kỷ niệm gắn với sự kiện {linkedMemories.length > 0 && <span className="text-ink-soft font-bold">· {linkedMemories.length}</span>}</h2>
                <Button size="sm" variant="outline" onClick={() => navigate(`/calendar/add?tab=memory&event_id=${id}&date=${event?.solar_date?.slice(0, 10) ?? ''}`)}>
                  <Icon name="plus" size={16} /> Thêm kỷ niệm
                </Button>
              </div>
              {linkedMemories.length === 0 ? (
                <p className="text-sm text-ink-soft">Chưa có kỷ niệm nào được gắn. Sau sự kiện, hãy lưu lại những khoảnh khắc của gia đình.</p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {linkedMemories.map((m, mi) => (
                    <li key={m.id} className="animate-scale-in" style={{ animationDelay: `${mi * 40}ms`, opacity: 0 }}>
                      <button onClick={() => navigate(`/memories/${m.id}`)} className="w-full flex items-center gap-3 rounded-2xl bg-warm-50 p-3 text-left hover:brightness-[0.98] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                        <LazyImage src={m.cover_photo_url} alt={m.title} wrapperClassName="w-14 h-14 rounded-xl flex-shrink-0" imgClassName="object-cover"
                          fallback={<span className="w-14 h-14 rounded-xl bg-primary-light flex items-center justify-center text-primary-dark"><Icon name="image" size={22} /></span>} />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-ink truncate">{m.title}</span>
                          <span className="block text-xs text-ink-soft">{new Date(m.event_date).toLocaleDateString('vi-VN')}{m.photo_count > 0 ? ` · ${m.photo_count} ảnh` : ''}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-5 min-w-0">
            {/* Lời nhắc */}
            {event && (
              <section className={card}>
                <h2 className="font-display text-lg font-extrabold text-ink">Lời nhắc</h2>
                <ul className="space-y-2 text-sm text-ink">
                  <li className="flex items-center gap-2"><Icon name="refresh" size={18} className="text-primary-dark" /> Lặp lại: {RECURRENCE_LABELS[event.recurrence || 'none']}</li>
                  <li className="flex items-center gap-2"><Icon name="bell" size={18} className="text-primary-dark" /> {event.remind_days_before ? `Nhắc trước ${event.remind_days_before} ngày` : 'Không nhắc trước'}</li>
                  {event.is_private && <li className="flex items-center gap-2"><Icon name="lock" size={18} className="text-primary-dark" /> Riêng tư</li>}
                </ul>
                {event.notes && <p className="rounded-2xl bg-bg px-4 py-3 text-sm text-ink-soft whitespace-pre-wrap">{event.notes}</p>}
              </section>
            )}

            {/* Lời chúc gắn với sự kiện */}
            <section className={card}>
              <h2 className="font-display text-lg font-extrabold text-ink">Lời chúc {linkedGreetings.length > 0 && <span className="text-ink-soft font-bold">· {linkedGreetings.length}</span>}</h2>
              {linkedGreetings.length === 0 ? (
                <p className="text-sm text-ink-soft">Chưa có lời chúc nào cho dịp này.</p>
              ) : (
                <ul className="space-y-3">
                  {linkedGreetings.map(g => (
                    <li key={g.id} className="flex items-start gap-3">
                      <Avatar src={g.sender.avatar_url} name={g.sender.name} size="sm" className="mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-ink-soft"><span className="font-bold text-ink">{g.sender.name}</span> → {g.receiver.name} · {new Date(g.created_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</p>
                        <p className="text-sm text-ink leading-relaxed line-clamp-3">{g.content}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Vùng nguy hiểm */}
            <section className="bg-surface border border-danger/40 rounded-4xl p-5 md:p-6 space-y-3">
              <h2 className="font-display text-lg font-extrabold text-danger">Xoá sự kiện</h2>
              <p className="text-sm text-ink-soft">Xoá sự kiện này khỏi lịch của gia đình. Không thể hoàn tác.</p>
              <Button variant="danger" size="sm" onClick={() => setPendingDelete(true)}><Icon name="trash" size={16} /> Xoá sự kiện</Button>
            </section>
          </div>
        </div>
      )}

      <ConfirmModal
        open={pendingDelete}
        title="Xoá sự kiện"
        message="Xoá sự kiện này? Không thể hoàn tác."
        confirmLabel="Xoá sự kiện"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setPendingDelete(false)}
      />
    </div>
  )
}
