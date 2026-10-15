import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { Input } from '../../components/Input'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Icon } from '../../components/Icon'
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
  const [creatingMemory, setCreatingMemory] = useState(false)

  useEffect(() => {
    if (!currentFamily || isHoliday) { setLoading(false); return }
    const fid = currentFamily.id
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

  if (loading) return <PageLoader />

  if (notFound) {
    return (
      <div className="page-container max-w-3xl animate-fade-in space-y-6">
        <button
          onClick={() => navigate('/calendar')}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink transition-colors group"
        >
          <span className="transition-transform group-hover:-translate-x-0.5">←</span> Quay lại Lịch
        </button>
        <EmptyState
          icon={<Icon name="search" size={36} className="text-primary" />}
          title="Không tìm thấy sự kiện"
          message="Sự kiện này có thể đã bị xoá hoặc bạn không có quyền xem."
          action={<Button onClick={() => navigate('/calendar')}>Về trang Lịch</Button>}
        />
      </div>
    )
  }

  const fid = currentFamily?.id ?? ''
  const doneCount = todos.filter(isDone).length

  // Thêm ảnh nhanh: tự tạo kỷ niệm gắn với sự kiện này → trang upload ngay, không hiện form.
  const quickAddMemory = async () => {
    if (!currentFamily || creatingMemory) return
    setCreatingMemory(true)
    try {
      const date = event?.solar_date?.slice(0, 10) ?? ''
      const res = await memoryService.createMemory(currentFamily.id, {
        title: event?.title ?? `Ảnh ${date}`,
        event_date: date,
        event_id: id,
        visibility_scope: 'family',
      })
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể tạo, vui lòng thử lại.'))
      setCreatingMemory(false)
    }
  }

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

  return (
    <div className="page-container max-w-3xl animate-fade-in space-y-6">
      <button
        onClick={() => navigate('/calendar')}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink transition-colors group"
      >
        <span className="transition-transform group-hover:-translate-x-0.5">←</span> Quay lại Lịch
      </button>

      <div className="bg-figma-gradient relative overflow-hidden rounded-4xl p-6 md:p-8 text-white shadow-premium animate-fade-in">
        <div className="absolute inset-0 bg-gradient-to-r from-primary-dark via-primary to-primary-mid opacity-80" />
        <div className="absolute right-0 top-0 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/15 flex items-center justify-center text-3xl flex-shrink-0 shadow-sm">
              {event?.category_icon || <Icon name="calendar" size={26} />}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80 mb-1">
                {event ? `${new Date(event.solar_date).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })}${event.lunar_month ? ` · Âm lịch ${event.lunar_day}/${event.lunar_month}${event.is_leap_month ? ' (nhuận)' : ''}` : ''}` : ''}
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2 flex-wrap">
                {event?.title || 'Sự kiện'}
                {event && event.family_id !== currentFamily?.id && event.family_name && (
                  <Badge color="gray">{event.family_name}</Badge>
                )}
              </h1>
              {event?.category_name && <p className="text-sm font-medium text-white/90 mt-1.5">{event.category_name}</p>}
            </div>
          </div>
          {(event || isHoliday) && (
            <div className="flex flex-wrap gap-2 flex-shrink-0">
              {!isHoliday && (
                <Button size="sm" onClick={() => navigate(`/greetings/send?event_id=${id}&event_title=${encodeURIComponent(event?.title ?? '')}&occasion=${encodeURIComponent(event?.event_type ?? '')}`)} className="!bg-white/15 !border !border-white/40 !text-white hover:!bg-white/25">
                  <Icon name="mail-heart" size={15} /> Gửi lời chúc
                </Button>
              )}
              <Button size="sm" onClick={handleExportIcs} className="!bg-white/15 !border !border-white/40 !text-white hover:!bg-white/25">
                <Icon name="calendar" size={15} /> Thêm vào lịch (.ics)
              </Button>
            </div>
          )}
        </div>
      </div>

      {event && (event.recurrence !== 'none' || event.is_private || event.notes) && (
        <Card padding="md" className="bg-surface flex flex-wrap items-center gap-2">
          <Badge color="blue"><span className="inline-flex items-center gap-1"><Icon name="refresh" size={12} /> {RECURRENCE_LABELS[event.recurrence || 'none']}</span></Badge>
          {event.is_private && <Badge color="yellow"><span className="inline-flex items-center gap-1"><Icon name="lock" size={12} /> Riêng tư</span></Badge>}
          {event.notes && <p className="w-full text-sm text-ink-soft bg-warm-50 p-3 rounded-xl mt-2">{event.notes}</p>}
        </Card>
      )}

      {isHoliday ? (
        <Card padding="lg" className="bg-surface">
          <p className="text-sm text-muted italic">Đây là ngày lễ truyền thống được thêm tự động — không thể chỉnh sửa.</p>
        </Card>
      ) : (
        <>
          <div className="grid md:grid-cols-2 gap-6 items-start">
            {/* Việc cần làm */}
            <Card padding="lg" className="bg-surface space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink flex items-center gap-2 !mb-0">
                  <Icon name="check" size={16} className="text-success" /> Việc cần làm {todos.length > 0 && <span className="text-muted font-bold">({doneCount}/{todos.length})</span>}
                </h3>
                {todos.length === 0 && (
                  <button onClick={applyTemplate} className="text-sm font-bold text-primary hover:text-primary-dark">+ Dùng mẫu</button>
                )}
              </div>
              <div className="space-y-2">
                {todos.length === 0 && <p className="text-sm text-muted">Chưa có việc nào. Thêm mới hoặc dùng danh sách mẫu gợi ý.</p>}
                {todos.map(t => (
                  <div key={t.id} className="flex items-center gap-3 py-2 border-b border-warm-100 last:border-0">
                    <input type="checkbox" checked={isDone(t)} onChange={() => toggleTodo(t)}
                      className="rounded border-border w-5 h-5 text-success focus:ring-success/20 cursor-pointer" />
                    <span className={`flex-1 text-sm font-medium ${isDone(t) ? 'line-through text-ink-faint' : 'text-ink'}`}>{t.title}</span>
                    <button onClick={() => removeTodo(t.id)} aria-label={`Xoá việc "${t.title}"`} className="text-muted hover:text-danger transition-colors"><Icon name="x" size={14} /></button>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <Input className="flex-1" placeholder="Thêm việc cần làm..." value={newTodo}
                  onChange={e => setNewTodo(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTodo() } }} />
                <Button type="button" onClick={addTodo}>Thêm</Button>
              </div>
            </Card>

            {/* Người cần mời */}
            <Card padding="lg" className="bg-surface space-y-4">
              <h3 className="text-base font-bold text-ink flex items-center gap-2 !mb-0">
                <Icon name="users" size={16} className="text-primary" /> Người cần mời ({invitees.length})
              </h3>
              <div className="space-y-2">
                {invitees.length === 0 && <p className="text-sm text-muted">Chưa có ai trong danh sách mời.</p>}
                {invitees.map(inv => (
                  <div key={inv.id} className="flex items-center gap-3 py-2 border-b border-warm-100 last:border-0">
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-extrabold flex-shrink-0 ${STATUS_RING[inv.status]}`}>
                      {initial(inv.name)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-ink truncate">{inv.name}</p>
                      {inv.phone && <p className="text-xs text-muted">{inv.phone}</p>}
                    </div>
                    <button onClick={() => cycleStatus(inv)} className="px-3 py-1 rounded-full bg-primary-light text-primary-dark text-xs font-bold hover:brightness-95 flex-shrink-0">
                      {STATUS_LABELS[inv.status]}
                    </button>
                    <button onClick={() => removeInvitee(inv.id)} aria-label={`Xoá ${inv.name} khỏi danh sách mời`} className="text-muted hover:text-danger transition-colors flex-shrink-0"><Icon name="x" size={14} /></button>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <Input className="flex-1" placeholder="Thêm người cần mời..." value={newInvitee}
                  onChange={e => setNewInvitee(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addInvitee() } }} />
                <Button type="button" onClick={addInvitee}>Thêm</Button>
              </div>
            </Card>
          </div>

          {/* Kỷ niệm gắn với sự kiện này */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <Icon name="image" size={16} className="text-danger" />
                Kỷ niệm gắn với sự kiện này
                {linkedMemories.length > 0 && <span className="text-muted font-bold">({linkedMemories.length})</span>}
              </h3>
              <Button size="sm" loading={creatingMemory} onClick={quickAddMemory}>
                <Icon name="camera" size={14} /> Thêm ảnh
              </Button>
            </div>
            {linkedMemories.length === 0 ? (
              <div className="bg-warm-50 rounded-2xl border border-border/60 p-5 text-center space-y-2">
                <span className="w-12 h-12 mx-auto rounded-2xl bg-primary-light flex items-center justify-center"><Icon name="camera" size={22} className="text-primary" /></span>
                <p className="text-sm font-bold text-ink">Chưa có kỷ niệm nào được gắn</p>
                <p className="text-xs text-muted">Sau sự kiện, hãy lưu lại những khoảnh khắc gia đình.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {linkedMemories.map(m => (
                  <button
                    key={m.id}
                    onClick={() => navigate(`/memories/${m.id}`)}
                    className="flex items-center gap-3 bg-surface hover:bg-primary-light/30 rounded-2xl border border-border/60 p-3 text-left transition-colors group"
                  >
                    {m.cover_photo_url ? (
                      <LazyImage
                        src={m.cover_photo_url}
                        alt={m.title}
                        wrapperClassName="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0"
                        imgClassName="object-cover"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-primary-light flex items-center justify-center flex-shrink-0">
                        <Icon name="image" size={22} className="text-primary/40" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-ink group-hover:text-primary truncate transition-colors">{m.title}</p>
                      <p className="text-xs text-muted">{new Date(m.event_date).toLocaleDateString('vi-VN')}{m.photo_count > 0 ? ` · ${m.photo_count} ảnh` : ''}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* P1 #14: Lời chúc gắn với sự kiện */}
          {linkedGreetings.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <Icon name="mail-heart" size={16} className="text-primary" /> Lời chúc cho sự kiện này <span className="text-muted font-bold">({linkedGreetings.length})</span>
              </h3>
              <div className="space-y-2">
                {linkedGreetings.map(g => (
                  <div key={g.id} className="flex items-start gap-3 bg-surface rounded-2xl border border-border/60 p-3">
                    <Avatar src={g.sender.avatar_url} name={g.sender.name} size="sm" className="flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-muted mb-1">
                        <span className="text-ink">{g.sender.name}</span> → {g.receiver.name}
                        {g.occasion && <span className="ml-1 text-primary">· {g.occasion}</span>}
                        <span className="ml-1.5">{new Date(g.created_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                      </p>
                      <p className="text-sm text-ink leading-relaxed line-clamp-2">{g.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button variant="danger" onClick={() => setPendingDelete(true)}>Xoá sự kiện</Button>
        </>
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
