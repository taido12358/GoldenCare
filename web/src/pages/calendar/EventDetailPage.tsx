import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { useFamilyStore } from '../../store/useFamilyStore'
import {
  calendarService, CalendarEvent, EventTodo, EventInvitee, Recurrence,
} from '../../services/calendarService'
import { palette } from '../../config/theme'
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

  useEffect(() => {
    if (!currentFamily || isHoliday) { setLoading(false); return }
    const fid = currentFamily.id
    Promise.all([
      calendarService.getEvent(fid, id),
      calendarService.getTodos(fid, id),
      calendarService.getInvitees(fid, id),
    ]).then(([ev, td, inv]) => {
      setEvent(ev.data.data.event)
      setTodos(td.data.data.todos)
      setInvitees(inv.data.data.invitees)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, id, isHoliday])

  if (loading) return <PageLoader />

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
  const handleDelete = async () => {
    if (!confirm('Xoá sự kiện này?')) return
    try {
      await calendarService.deleteEvent(fid, id)
      navigate('/calendar')
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không xoá được sự kiện'))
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
    <div className="page-container max-w-2xl animate-fade-in space-y-6">
      <PageHeader
        icon={event?.category_icon || '📅'}
        title={event?.title || 'Sự kiện'}
        subtitle={event ? `Dương: ${new Date(event.solar_date).toLocaleDateString('vi-VN')}${event.lunar_month ? ` · Âm: ${event.lunar_day}/${event.lunar_month}${event.is_leap_month ? ' (nhuận)' : ''}` : ''}` : ''}
        backTo="/calendar"
        backLabel="Quay lại Lịch"
        actions={event || isHoliday ? <Button variant="outline" size="sm" onClick={handleExportIcs}>📆 Thêm vào lịch (.ics)</Button> : undefined}
      />

      {event && (
        <Card padding="md" className="bg-wood-soft flex flex-wrap items-center gap-2">
          {event.category_name && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
              style={{ backgroundColor: (event.category_color || palette.primary.DEFAULT) + '22', color: event.category_color || palette.primary.DEFAULT }}>
              {event.category_icon} {event.category_name}
            </span>
          )}
          <Badge color="blue">🔁 {RECURRENCE_LABELS[event.recurrence || 'none']}</Badge>
          {event.is_private && <Badge color="yellow">🔒 Riêng tư</Badge>}
          {event.notes && <p className="w-full text-sm text-ink-soft bg-warm-50 p-3 rounded-xl mt-2">{event.notes}</p>}
        </Card>
      )}

      {isHoliday ? (
        <Card padding="lg" className="bg-wood-soft">
          <p className="text-sm text-muted italic">Đây là ngày lễ truyền thống được thêm tự động — không thể chỉnh sửa.</p>
        </Card>
      ) : (
        <>
          {/* Việc cần làm */}
          <Card padding="lg" className="bg-wood-soft space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="section-title !mb-0">✅ Việc cần làm {todos.length > 0 && <span className="text-muted font-bold">({doneCount}/{todos.length})</span>}</h3>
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
                  <button onClick={() => removeTodo(t.id)} aria-label={`Xoá việc "${t.title}"`} className="text-muted hover:text-danger font-bold">✕</button>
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
          <Card padding="lg" className="bg-wood-soft space-y-4">
            <h3 className="section-title !mb-0">👥 Người cần mời ({invitees.length})</h3>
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
                  <button onClick={() => removeInvitee(inv.id)} aria-label={`Xoá ${inv.name} khỏi danh sách mời`} className="text-muted hover:text-danger font-bold flex-shrink-0">✕</button>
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

          <Button variant="danger" onClick={handleDelete}>Xoá sự kiện</Button>
        </>
      )}
    </div>
  )
}
